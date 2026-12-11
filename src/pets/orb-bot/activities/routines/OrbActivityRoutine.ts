import type { EngineSnapshot } from "../../../../core/contracts/EngineSnapshot";
import type { HabitatController } from "../../../../core/contracts/PetRenderer";
import type { HabitatLayout } from "../../../../core/habitat/HabitatLayout";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbNavigator3D } from "../../render/OrbNavigator3D";

export interface RoutineContext {
    readonly dtSec: number;
    readonly phase: number;
    readonly vitality: number;
    readonly snapshot: EngineSnapshot;
    readonly navigator: OrbNavigator3D;
    readonly layout: HabitatLayout;
    readonly habitat?: HabitatController;
    isAtTarget: (threshold?: number) => boolean;
}

export interface OrbActivityRoutine {
    enter?(ctx: RoutineContext): void;
    update(ctx: RoutineContext): ActivityChoreography;
    getActivePoiId?(): string | undefined;
    isDockedAtProp?(): boolean;
}
