import type { ResolvedSpot } from "../../../../core/habitat/HabitatLayout";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class IdleRoamRoutine implements OrbActivityRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private timer = 0;

    enter(ctx: RoutineContext): void {
        ctx.navigator.setHopStyle("NONE");
        ctx.navigator.clearLookTarget();
        ctx.habitat?.setDockProp(null);
        this.pickNextWaypoint(ctx);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        this.timer -= ctx.dtSec;
        if (this.timer <= 0) {
            this.pickNextWaypoint(ctx);
        }

        return {
            bounceY: 0,
            roll: 0,
            breathScale: 0,
            squash: 0,
            eyeOverride: null,
            particleToSpawn: null,
        };
    }

    getActivePoiId(): string | undefined {
        return this.activeSpot?.key;
    }

    private pickNextWaypoint(ctx: RoutineContext): void {
        this.timer = 4.0 + Math.random() * 5.0;
        this.activeSpot = ctx.layout.pickSpot([], "ROAM", this.activeSpot?.key);
        ctx.habitat?.setTarget(this.activeSpot.useStance.position, 0.42);
    }
}
