import { EngineSnapshot } from "../../../core/contracts/EngineSnapshot";
import { HabitatController } from "../../../core/contracts/PetRenderer";
import { HabitatLayout } from "../../../core/models/HabitatLayout";
import { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { OrbNavigator3D } from "../render/OrbNavigator3D";

export interface RoutineContext {
    dtSec: number;
    phase: number;
    vitality: number;
    snapshot: EngineSnapshot;
    navigator: OrbNavigator3D;
    layout: HabitatLayout;
    habitat?: HabitatController;
}

export interface OrbActivityRoutine {
    enter?(ctx: RoutineContext): void;
    update(ctx: RoutineContext): ActivityChoreography;
    getActivePoiId?(): string | undefined;
}
