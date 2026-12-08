import type { EngineSnapshot } from "./EngineSnapshot";

export interface HabitatController {
    setTarget(target: { x?: number; y?: number; z?: number }, speedMultiplier?: number): void;
    setFreeFloating(free: boolean): void;
}

export interface PetRenderer {
    update(dtSec: number, snapshot: EngineSnapshot, habitat?: HabitatController): void;
    render(ctx: CanvasRenderingContext2D, width: number, height: number, snapshot: EngineSnapshot): void;
}
