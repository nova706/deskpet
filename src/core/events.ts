export type PetEventKind =
  | "touch"
  | "touchUp"
  | "pwr"
  | "boot"
  | "shake"
  | "tilt"
  | "loudNoise"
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
