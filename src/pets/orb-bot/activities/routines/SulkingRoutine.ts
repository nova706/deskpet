import type { ResolvedSpot } from "../../../../core/habitat/HabitatLayout";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class SulkingRoutine implements OrbActivityRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private sulkSide = 1;
    private tuckedIn = false;
    private travelElapsed = 0;

    enter(ctx: RoutineContext): void {
        this.tuckedIn = false;
        this.travelElapsed = 0;
        ctx.navigator.setHopStyle("NONE");
        ctx.habitat?.setDockProp(null);

        this.activeSpot = ctx.layout.pickSpot([], "SULK", this.activeSpot?.key);
        const pos = this.activeSpot.useStance.position;
        this.sulkSide = pos.gx >= pos.gy ? 1 : -1;
        ctx.habitat?.setTarget(pos, 0.52);
        ctx.navigator.lookAt(this.sulkSide * 0.5, 0.25);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        if (!this.tuckedIn) {
            this.travelElapsed += ctx.dtSec;
            if (ctx.isAtTarget(0.28) || this.travelElapsed > 3.2) {
                this.tuckedIn = true;
                const stance = this.activeSpot?.useStance;
                ctx.navigator.lookAt(stance?.yaw ?? this.sulkSide * 1.25, stance?.pitch ?? 0.35);
            }
        }

        return {
            bounceY: 0,
            roll: this.tuckedIn
                ? this.sulkSide * 0.08 + Math.sin(ctx.phase * 1.1) * 0.02
                : this.sulkSide * 0.04,
            breathScale: 0,
            squash: 0,
            eyeOverride: null,
            particleToSpawn: null,
        };
    }

    getActivePoiId(): string | undefined {
        return this.activeSpot?.key;
    }
}
