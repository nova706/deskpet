import type { FaceExtra } from "../animation/facePose";
import type { PetEvent } from "../core/events";
import type { RenderScene } from "../render/scene";

export interface GameTouch {
  x: number;
  y: number;
}

export interface MiniGame {
  id: string;
  label: string;
  start(): void;
  stop(): void;
  tick(dt: number): PetEvent[];
  onTouch(touch: GameTouch): PetEvent[];
  extras(): FaceExtra[];
    scene(): RenderScene | null;
  active(): boolean;
}
