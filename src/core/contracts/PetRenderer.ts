import type { EngineSnapshot } from "./EngineSnapshot";

export interface PetRenderer {
  update(dtSec: number, snapshot: EngineSnapshot): void;
  render(ctx: CanvasRenderingContext2D, width: number, height: number, snapshot: EngineSnapshot): void;
}
