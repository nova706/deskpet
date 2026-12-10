import type { HabitatPoi } from "../../../../core/habitat/HabitatLayout";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class IdleRoamRoutine implements OrbActivityRoutine {
    private activePoi: HabitatPoi | null = null;
    private timer = 0;

    enter(ctx: RoutineContext): void {
        ctx.navigator.setHopStyle("NONE");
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
        return this.activePoi?.id;
    }

    private pickNextWaypoint(ctx: RoutineContext): void {
        this.timer = 4.0 + Math.random() * 5.0;
        this.activePoi = ctx.layout.pickRandom("ROAM", this.activePoi?.id);
        ctx.habitat?.setTarget(this.activePoi.position, 0.42);
    }
}
