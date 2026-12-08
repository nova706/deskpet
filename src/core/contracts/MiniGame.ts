import type { HardwareHAL } from "./HardwareHAL";
import type { Trigger } from "./Trigger";

export interface GameEntity {
  x: number;
  y: number;
  radius: number;
  kind: string;
}

export interface GameRenderState {
  id: string;
  label: string;
  score: number;
  entities: GameEntity[];
}

export interface MiniGame {
  readonly id: string;
  readonly label: string;
  readonly active: boolean;
  start(): void;
  stop(): void;
  tick(dtSec: number, hal: HardwareHAL): Trigger | null;
  getState(): GameRenderState;
}
