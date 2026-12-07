import { ALL_EMOTIONS, LADDER, type Emotion } from "./emotions";
import { BASELINE, DRIFT_PER_SEC, type Stats, STAT_KEYS } from "./stats";
import {
  TRIGGER_RULES,
  type Trigger,
  type TriggerSource,
} from "./triggers";

export interface EmotionMachineConfig {
  tauSeconds: number;
  maxStatRate: number;
  minDwellMs: number;
  hysteresis: number;
  idleTriggerIntervalMs: number;
}

export interface GameState {
  stats: Stats;
  rawStats: Stats;
  emotion: Emotion;
  targetEmotion: Emotion;
}

export const DEFAULT_CONFIG: EmotionMachineConfig = {
  tauSeconds: 4,
  maxStatRate: 6,
  minDwellMs: 1500,
  hysteresis: 6,
  idleTriggerIntervalMs: 15_000,
};

const EMOTION_PROTOTYPES: Record<Emotion, Stats> = {
  JOYFUL: { wellbeing: 88, energy: 78, social: 85, confidence: 82 },
  INTIMATE: { wellbeing: 82, energy: 42, social: 92, confidence: 75 },
  PEACEFUL: { wellbeing: 82, energy: 28, social: 66, confidence: 72 },
  CONTENT: { wellbeing: 65, energy: 40, social: 55, confidence: 60 },
  BORED: { wellbeing: 42, energy: 36, social: 28, confidence: 48 },
  DISAPPOINTED: { wellbeing: 32, energy: 38, social: 30, confidence: 36 },
  HURT: { wellbeing: 28, energy: 34, social: 24, confidence: 25 },
  DEPRESSED: { wellbeing: 18, energy: 20, social: 18, confidence: 24 },
  DESPAIR: { wellbeing: 8, energy: 12, social: 10, confidence: 10 },
  MAD: { wellbeing: 25, energy: 82, social: 24, confidence: 28 },
  IDLE: { wellbeing: 65, energy: 52, social: 52, confidence: 55 },
  TIRED: { wellbeing: 40, energy: 12, social: 40, confidence: 45 },
};

const graph = buildGraph();

export class EmotionMachine {
  private raw: Stats = { ...BASELINE };
  private smooth: Stats = { ...BASELINE };
  private current: Emotion = "CONTENT";
  private target: Emotion = "CONTENT";
  labLocked = false;

  private dwellMs = 0;
  private idleTriggerMs = 0;
  private readonly triggerCooldowns = new Map<Trigger, number>();

  constructor(private readonly cfg: EmotionMachineConfig = DEFAULT_CONFIG) {
    if (
      !Number.isFinite(cfg.tauSeconds) || cfg.tauSeconds <= 0 ||
      !Number.isFinite(cfg.maxStatRate) || cfg.maxStatRate <= 0 ||
      !Number.isFinite(cfg.minDwellMs) || cfg.minDwellMs < 0 ||
      !Number.isFinite(cfg.hysteresis) || cfg.hysteresis < 0 ||
      !Number.isFinite(cfg.idleTriggerIntervalMs) || cfg.idleTriggerIntervalMs <= 0
    ) {
      throw new RangeError("Invalid emotion machine configuration");
    }
  }

  state(): GameState {
    return {
      stats: { ...this.smooth },
      rawStats: { ...this.raw },
      emotion: this.current,
      targetEmotion: this.target,
    };
  }

  setStats(values: Partial<Stats>): void {
    for (const key of STAT_KEYS) {
      const value = values[key];
      if (value !== undefined) {
        const stat = clampStat(value);
        this.raw[key] = stat;
        this.smooth[key] = stat;
      }
    }
  }

  apply(delta: Partial<Stats>): void {
    for (const key of STAT_KEYS) {
      const value = delta[key];
      if (value !== undefined) {
        if (!Number.isFinite(value)) throw new TypeError(`Invalid ${key} delta`);
        this.raw[key] = clampStat(this.raw[key] + value);
      }
    }
  }

  canTrigger(trigger: Trigger, source: TriggerSource = "user"): boolean {
    const rule = TRIGGER_RULES[trigger];
    return (
      rule.sources.includes(source) &&
      (source !== "user" || rule.userTriggerable) &&
      (rule.allowedIn === "ANY" || rule.allowedIn.includes(this.current)) &&
      (this.triggerCooldowns.get(trigger) ?? 0) <= 0
    );
  }

  availableTriggers(source: TriggerSource = "user"): Trigger[] {
    return (Object.keys(TRIGGER_RULES) as Trigger[]).filter((trigger) =>
      this.canTrigger(trigger, source),
    );
  }

  trigger(trigger: Trigger, source: TriggerSource = "user"): boolean {
    if (!this.canTrigger(trigger, source)) return false;
    const rule = TRIGGER_RULES[trigger];
    this.apply(rule.delta);
    if (rule.cooldownMs > 0) {
      this.triggerCooldowns.set(trigger, rule.cooldownMs);
    }
    return true;
  }

  tick(dtMs: number, environment: { battery?: number; charging?: boolean } = {}): Emotion {
    if (!Number.isFinite(dtMs) || dtMs < 0) {
      throw new RangeError("Tick duration must be a non-negative finite number");
    }
    if (environment.battery !== undefined && (
      !Number.isFinite(environment.battery) ||
      environment.battery < 0 ||
      environment.battery > 1
    )) {
      throw new RangeError("Battery level must be between 0 and 1");
    }
    if (this.labLocked) {
      this.updateTarget();
      this.dwellMs += dtMs;
      if (this.current !== this.target && this.dwellMs >= this.cfg.minDwellMs) {
        this.current = nextHop(this.current, this.target);
        this.dwellMs = 0;
      }
      return this.current;
    }

    for (const [trigger, remaining] of this.triggerCooldowns) {
      const next = remaining - dtMs;
      if (next <= 0) this.triggerCooldowns.delete(trigger);
      else this.triggerCooldowns.set(trigger, next);
    }

    const dtSec = dtMs / 1000;
    for (const key of STAT_KEYS) {
      this.raw[key] = clampStat(this.raw[key] + DRIFT_PER_SEC[key] * dtSec);
    }

    if (environment.battery !== undefined) {
      const target = (environment.charging
        ? Math.max(environment.battery, 0.55)
        : environment.battery) * 100;
      const rate = environment.charging ? 0.08 : 0.04;
      this.raw.energy = clampStat(
        this.raw.energy + (target - this.raw.energy) * Math.min(1, rate * dtSec),
      );
    }

    this.idleTriggerMs += dtMs;
    while (this.idleTriggerMs >= this.cfg.idleTriggerIntervalMs) {
      this.idleTriggerMs -= this.cfg.idleTriggerIntervalMs;
      this.trigger("IGNORE_TICK", "system");
    }

    this.smoothStats(dtMs);
    this.updateTarget();
    this.dwellMs += dtMs;
    if (this.current !== this.target && this.dwellMs >= this.cfg.minDwellMs) {
      this.current = nextHop(this.current, this.target);
      this.dwellMs = 0;
    }
    return this.current;
  }

  private smoothStats(dtMs: number): void {
    const alpha = 1 - Math.exp(-dtMs / 1000 / this.cfg.tauSeconds);
    const cap = this.cfg.maxStatRate * dtMs / 1000;
    for (const key of STAT_KEYS) {
      const step = (this.raw[key] - this.smooth[key]) * alpha;
      this.smooth[key] += Math.max(-cap, Math.min(cap, step));
    }
  }

  private updateTarget(): void {
    const best = nearest(this.smooth);
    const currentDistance = distance(this.smooth, EMOTION_PROTOTYPES[this.target]);
    const bestDistance = distance(this.smooth, EMOTION_PROTOTYPES[best]);
    if (best !== this.target && bestDistance + this.cfg.hysteresis < currentDistance) {
      this.target = best;
    }
  }
}

function clampStat(value: number): number {
  if (!Number.isFinite(value)) throw new TypeError("Stat values must be finite");
  return Math.max(0, Math.min(100, value));
}

function distance(a: Stats, b: Stats): number {
  let total = 0;
  for (const key of STAT_KEYS) total += (a[key] - b[key]) ** 2;
  return Math.sqrt(total);
}

function nearest(stats: Stats): Emotion {
  let best: Emotion = "CONTENT";
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const emotion of ALL_EMOTIONS) {
    const candidate = distance(stats, EMOTION_PROTOTYPES[emotion]);
    if (candidate < bestDistance) {
      best = emotion;
      bestDistance = candidate;
    }
  }
  return best;
}

function buildGraph(): Map<Emotion, Set<Emotion>> {
  const result = new Map<Emotion, Set<Emotion>>();
  for (const emotion of ALL_EMOTIONS) result.set(emotion, new Set());
  for (const [a, b] of LADDER) {
    result.get(a)!.add(b);
    result.get(b)!.add(a);
  }
  return result;
}

function nextHop(start: Emotion, target: Emotion): Emotion {
  const queue: Emotion[] = [start];
  const previous = new Map<Emotion, Emotion | null>([[start, null]]);
  for (let index = 0; index < queue.length; index++) {
    const emotion = queue[index];
    if (emotion === target) break;
    for (const neighbor of graph.get(emotion) ?? []) {
      if (previous.has(neighbor)) continue;
      previous.set(neighbor, emotion);
      queue.push(neighbor);
    }
  }

  let step = target;
  while (previous.get(step) !== start && previous.get(step) !== null) {
    const parent = previous.get(step);
    if (!parent) return start;
    step = parent;
  }
  return previous.has(target) ? step : start;
}
