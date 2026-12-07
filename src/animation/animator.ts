import type { GameState } from "../core/gameMachine";
import { lerp } from "./math";
import type { PersonalityPack } from "../personality/types";
import {
  defaultEye,
  defaultFacePose,
  type EyePose,
  type ExtraKind,
  type FaceExtra,
  type FacePose,
} from "./facePose";
import { idleParamsFromState, type IdleParams } from "./idle";

export interface EmotePlay {
  id: string;
  lookX?: number;
  lookY?: number;
}

interface ActiveEmote {
  id: string;
  t: number;
  duration: number;
  lookX: number;
  lookY: number;
  holdLids: boolean;
}

export class Animator {
  private blinkT = 0;
  private nextBlink = 1.2;
  private blinking = 0;
  private blinkDur = 0.14;
  private gazeX = 0;
  private gazeY = 0;
  private gazeTx = 0;
  private gazeTy = 0;
  private nextSaccade = 1;
  private saccadeT = 0;
  private extras: FaceExtra[] = [];
  private emote: ActiveEmote | null = null;
  private selectedBaseState: string | null = null;
  private baseState = "";
  private baseStateFrom = "";
  private baseStatePhase = 1;
  private noiseA = Math.random() * 100;
  private noiseB = Math.random() * 100;

  play(emote: EmotePlay): void {
    const duration = emoteDuration(emote.id);
    this.emote = {
      id: emote.id,
      t: 0,
      duration,
      lookX: emote.lookX ?? (Math.random() * 2 - 1) * 0.75,
      lookY: emote.lookY ?? (Math.random() * 0.6 - 0.15),
      holdLids: emote.id === "happyCrescents" || emote.id === "sleepy",
    };
    if (emote.id === "hearts") this.spawn("heart", 3);
    if (emote.id === "lowBattery") this.spawn("bolt", 1);
    if (emote.id === "sleepy") this.spawn("zzz", 2);
    if (emote.id === "charged") this.spawn("spark", 2);
  }

  selectBaseState(id: string | null): void {
    this.selectedBaseState = id;
  }

  playing(): string | null {
    return this.emote?.id ?? null;
  }

  addExtra(kind: ExtraKind, x: number, y: number, scale = 1): void {
    this.extras.push({ kind, x, y, t: 0, scale });
  }

  tick(
    dt: number,
    state: GameState,
    pack: PersonalityPack,
    tiltX: number,
    tiltY: number,
    timeSec: number,
  ): FacePose {
    const idle = idleParamsFromState(state.emotion, state.stats, pack.idle, tiltX, tiltY);
    this.advanceIdle(dt, idle);
    this.advanceEmote(dt);
    this.advanceExtras(dt);

    const pose = defaultFacePose();
    const breath = Math.sin(timeSec * idle.breathHz * Math.PI * 2) * idle.breathAmp;
    pose.breath = breath;
    pose.jitterX =
      Math.sin(timeSec * 5.1 + this.noiseA) * 0.6 * idle.jitter;
    pose.jitterY =
      Math.cos(timeSec * 4.3 + this.noiseB) * 0.5 * idle.jitter;

    const left = defaultEye();
    const right = defaultEye();
    const blink = this.blinkAmount();
    const openness = idle.lidRest * (1 - blink);

    for (const eye of [left, right]) {
      eye.openness = openness;
      eye.lookX = this.gazeX + idle.gazeBiasX;
      eye.lookY = this.gazeY + idle.gazeBiasY;
      eye.pupilScale = idle.pupilScale;
      eye.squint = state.emotion === "MAD"
        ? 0.25
        : state.stats.confidence < 40
          ? 0.12
          : 0;
    }

    if (state.emotion === "MAD") {
      left.brow = -0.45;
      right.brow = -0.45;
      pose.mouth = -0.35;
    } else if (
      state.emotion === "BORED" ||
      state.emotion === "DISAPPOINTED" ||
      state.emotion === "HURT" ||
      state.emotion === "DEPRESSED" ||
      state.emotion === "DESPAIR"
    ) {
      pose.mouth = -0.15;
      left.lookY += 0.08;
      right.lookY += 0.08;
    } else if (
      state.emotion === "JOYFUL" ||
      state.emotion === "INTIMATE"
    ) {
      pose.mouth = 0.35;
    } else {
      pose.mouth = 0.12;
    }

    if (this.emote) {
      applyEmote(this.emote, left, right, pose, idle);
      if (!this.emote.holdLids) {
        left.openness *= 1 - blink * 0.85;
        right.openness *= 1 - blink * 0.85;
      }
    }

    pose.left = left;
    pose.right = right;
    pose.extras = this.extras.map((e) => ({ ...e }));

    const targetBaseState =
      this.selectedBaseState ??
      pack.emotionStateFor?.(state.emotion);
    if (targetBaseState) {
      if (!this.baseState) {
        this.baseState = targetBaseState;
        this.baseStateFrom = targetBaseState;
        this.baseStatePhase = 1;
      } else if (targetBaseState !== this.baseState) {
        this.baseStateFrom = this.baseState;
        this.baseState = targetBaseState;
        this.baseStatePhase = 0;
      } else {
        this.baseStatePhase = Math.min(1, this.baseStatePhase + dt / 0.24);
      }

      pose.baseState = this.baseState;
      pose.baseStateFrom = this.baseStateFrom;
      pose.baseStatePhase = this.baseStatePhase;
      pose.emoteState = this.emote
        ? pack.emoteStateFor?.(this.emote.id)
        : undefined;
      pose.emoteStatePhase = this.emote ? emoteProgress(this.emote) : 0;
    }

    const runtimeState = pack.runtime?.resolve(pose, state);
    if (!targetBaseState && runtimeState && typeof runtimeState === "object" && "id" in runtimeState) {
      pose.expression = String((runtimeState as { id?: string }).id ?? pose.expression ?? "neutral");
    }

    return pose;
  }

  private advanceIdle(dt: number, idle: IdleParams): void {
    this.blinkT += dt;
    if (this.blinking > 0) {
      this.blinking -= dt;
    } else if (this.blinkT >= this.nextBlink) {
      this.blinkDur = Math.max(0.06, idle.blinkDuration);
      this.blinking = this.blinkDur;
      this.blinkT = 0;
      this.nextBlink = idle.blinkInterval * (0.7 + Math.random() * 0.6);
    }

    this.saccadeT += dt;
    if (this.saccadeT >= this.nextSaccade) {
      this.saccadeT = 0;
      this.nextSaccade = idle.saccadeInterval * (0.65 + Math.random() * 0.7);
      const amp = idle.saccadeAmplitude;
      this.gazeTx = (Math.random() * 2 - 1) * amp;
      this.gazeTy = (Math.random() * 2 - 1) * amp * 0.45;
    }
    const k = 1 - Math.exp(-dt * 8);
    this.gazeX += (this.gazeTx - this.gazeX) * k;
    this.gazeY += (this.gazeTy - this.gazeY) * k;
  }

  private blinkAmount(): number {
    if (this.blinking <= 0) return 0;
    const u = 1 - this.blinking / this.blinkDur;
    return u < 0.5 ? u / 0.5 : (1 - u) / 0.5;
  }

  private advanceEmote(dt: number): void {
    if (!this.emote) return;
    this.emote.t += dt;
    if (this.emote.t >= this.emote.duration) this.emote = null;
  }

  private advanceExtras(dt: number): void {
    for (const e of this.extras) e.t += dt;
    this.extras = this.extras.filter((e) => e.t < 1.4);
  }

  private spawn(kind: ExtraKind, count: number): void {
    for (let i = 0; i < count; i++) {
      this.extras.push({
        kind,
        x: 0.35 + Math.random() * 0.3,
        y: 0.18 + Math.random() * 0.2,
        t: -i * 0.12,
        scale: 0.8 + Math.random() * 0.4,
      });
    }
  }
}

function emoteDuration(id: string): number {
  switch (id) {
    case "startled":
      return 0.55;
    case "look":
      return 0.9;
    case "happyCrescents":
      return 1.35;
    case "hearts":
      return 1.5;
    case "sleepy":
      return 1.8;
    case "lowBattery":
      return 1.4;
    case "charged":
      return 1.2;
    case "annoyed":
      return 1.1;
    default:
      return 1;
  }

}

function emoteProgress(emote: ActiveEmote): number {
  const u = emote.t / emote.duration;
  if (u < 0.15) return u / 0.15;
  if (u > 0.75) return Math.max(0, 1 - (u - 0.75) / 0.25);
  return 1;
}

function applyEmote(
  emote: ActiveEmote,
  left: EyePose,
  right: EyePose,
  pose: FacePose,
  idle: IdleParams,
): void {
  const u = emote.t / emote.duration;
  const attack = u < 0.15 ? u / 0.15 : u > 0.75 ? Math.max(0, 1 - (u - 0.75) / 0.25) : 1;

  switch (emote.id) {
    case "look": {
      const lx = lerp(left.lookX, emote.lookX, attack);
      const ly = lerp(left.lookY, emote.lookY, attack);
      left.lookX = lx;
      right.lookX = lx;
      left.lookY = ly;
      right.lookY = ly;
      left.pupilScale = idle.pupilScale * (1 + 0.08 * attack);
      right.pupilScale = left.pupilScale;
      break;
    }
    case "happyCrescents": {
      left.crescent = attack;
      right.crescent = attack;
      left.openness = lerp(left.openness, 0.15, attack);
      right.openness = left.openness;
      pose.mouth = lerp(pose.mouth, 0.7, attack);
      break;
    }
    case "hearts": {
      left.crescent = attack * 0.65;
      right.crescent = attack * 0.65;
      pose.mouth = lerp(pose.mouth, 0.55, attack);
      break;
    }
    case "sleepy": {
      left.openness = lerp(left.openness, 0.18, attack);
      right.openness = lerp(right.openness, 0.22, attack);
      left.lookY = lerp(left.lookY, 0.35, attack);
      right.lookY = left.lookY;
      pose.mouth = lerp(pose.mouth, 0.05, attack);
      break;
    }
    case "startled": {
      left.openness = lerp(left.openness, 1, attack);
      right.openness = 1;
      left.squash = -0.18 * attack;
      right.squash = -0.18 * attack;
      left.pupilScale = lerp(left.pupilScale, 0.7, attack);
      right.pupilScale = left.pupilScale;
      left.brow = 0.55 * attack;
      right.brow = 0.55 * attack;
      pose.mouth = lerp(pose.mouth, 0.4, attack);
      break;
    }
    case "lowBattery": {
      left.openness = lerp(left.openness, 0.28, attack);
      right.openness = lerp(right.openness, 0.22, attack);
      pose.mouth = lerp(pose.mouth, -0.2, attack);
      break;
    }
    case "charged": {
      left.crescent = attack * 0.4;
      right.crescent = attack * 0.4;
      pose.mouth = lerp(pose.mouth, 0.5, attack);
      break;
    }
    case "annoyed": {
      left.squint = lerp(left.squint, 0.45, attack);
      right.squint = left.squint;
      left.brow = lerp(left.brow, -0.7, attack);
      right.brow = left.brow;
      pose.mouth = lerp(pose.mouth, -0.55, attack);
      break;
    }
    default:
      break;
  }
}
