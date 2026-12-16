import type { ResolvedSpot } from "../../../../scene/HabitatLayout";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class IdleRoamRoutine extends BaseOrbRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private timer = 0;

    protected onEnter(ctx: RoutineContext): void {
        ctx.navigator.clearLookTarget();
        ctx.habitat?.setDockProp(null);
        this.pickNextWaypoint(ctx);
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        this.timer -= ctx.dtSec;
        if (this.timer <= 0) {
            this.pickNextWaypoint(ctx);
        }
        return this.choreography();
    }

    getActivePoiId(): string | undefined {
        return this.activeSpot?.key;
    }

    private pickNextWaypoint(ctx: RoutineContext): void {
        this.timer = 4.0 + Math.random() * 5.0;
        this.activeSpot = ctx.layout.pickSpot([], "ANY", this.activeSpot?.key);
        ctx.habitat?.setTarget(this.activeSpot.useStance.position, 0.42);
    }
}
