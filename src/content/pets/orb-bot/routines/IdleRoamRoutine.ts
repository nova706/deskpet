import { ResolvedSpot } from "../../../../scene/HabitatLayout";
import { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class IdleRoamRoutine extends BaseOrbRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private timer = 0;

    protected onEnter(ctx: RoutineContext): void {
        ctx.navigator.clearLookTarget();
        this.pickNextWaypoint(ctx);
    }

    protected onTravelUpdate(ctx: RoutineContext): ActivityChoreography {
        ctx.navigator.clearLookTarget();
        return this.choreography();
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
        this.timer = 4.0 + Math.random() * 4.5;
        this.activeSpot = ctx.layout.pickSpot([], "ANY", this.activeSpot?.key);
        this.moveToPoint(ctx, this.activeSpot.useStance.position, {
            speed: 0.72,
            hopStyle: "NONE",
            threshold: 0.25,
            timeoutSec: 3.5,
        });
    }
}
