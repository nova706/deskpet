import { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { RoutineContext } from "./routines/OrbActivityRoutine";

export interface OrbActivityRoutine {
    enter?(ctx: RoutineContext): void;
    update(ctx: RoutineContext): ActivityChoreography;
    getActivePoiId?(): string | undefined;
}
