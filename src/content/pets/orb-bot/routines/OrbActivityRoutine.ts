import type { EngineSnapshot } from "../../../../contracts/EngineSnapshot";
import type { HabitatController } from "../../../../contracts/PetRenderer";
import type { HabitatLayout } from "../../../../scene/HabitatLayout";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import type { OrbLocomotion } from "../render/OrbLocomotion";

export interface RoutineContext {
    readonly dtSec: number;
    readonly phase: number;
    readonly vitality: number;
    readonly snapshot: EngineSnapshot;
    readonly navigator: OrbLocomotion;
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
