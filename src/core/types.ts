export type MoodId =
  | "idle"
  | "happy"
  | "lonely"
  | "sleepy"
  | "startled"
  | "lowPower"
  | "playful"
  | "annoyed";

export type EmoteId =
  | "happyCrescents"
  | "sleepy"
  | "startled"
  | "hearts"
  | "lowBattery"
  | "charged"
  | "look"
  | "annoyed";

export interface Needs {
  affection: number;
  play: number;
  energy: number;
  calm: number;
  sleepiness: number;
}

export interface MoodSnapshot {
  id: MoodId;
  intensity: number;
  needs: Needs;
}

export type PetEventKind =
  | "touch"
  | "touchUp"
  | "pwr"
  | "boot"
  | "shake"
  | "tilt"
  | "chargeStart"
  | "chargeStop"
  | "lowBattery"
  | "gameHit"
  | "gameMiss"
  | "gameStart"
  | "gameEnd";

export interface PetEvent {
  kind: PetEventKind;
  at: number;
  x?: number;
  y?: number;
  magnitude?: number;
}

export interface WorldContext {
  needs: Needs;
  battery: number;
  charging: boolean;
  secondsSinceInteraction: number;
  lastEvents: PetEvent[];
  imuBurst: number;
  personalityId: string;
  hourOfDay: number;
}

export interface MoodProvider {
  /**
   * First pass: RulesMoodProvider.
   * Later: LlmMoodProvider posting WorldContext to a local LMStudio
   * OpenAI-compatible endpoint and returning the same MoodSnapshot shape.
   */
  update(world: WorldContext): MoodSnapshot;
}

export const NEED_KEYS: (keyof Needs)[] = [
  "affection",
  "play",
  "energy",
  "calm",
  "sleepiness",
];

export function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function defaultNeeds(): Needs {
  return {
    affection: 0.55,
    play: 0.4,
    energy: 0.8,
    calm: 0.7,
    sleepiness: 0.2,
  };
}
