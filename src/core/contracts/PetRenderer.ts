import type { EngineSnapshot } from "./EngineSnapshot";
import type { HabitatProp, PropCollisionBox } from "./HabitatProp";

export interface HabitatController {
    setTarget(target: { gx?: number; gy?: number; gz?: number }, speedMultiplier?: number): void;
    setFreeFloating(free: boolean): void;
    /** Exempts the target prop's collision box while docking into it; pass null to clear */
    setDockProp(prop: HabitatProp | null): void;
    setObstacles?(boxes: readonly PropCollisionBox[]): void;
}

export interface PetRenderer {
    update(dtSec: number, snapshot: EngineSnapshot, habitat?: HabitatController): void;
    render(ctx: CanvasRenderingContext2D, width: number, height: number, snapshot: EngineSnapshot): void;
    setTimeOfDay?(hour: number | null): void;
}
