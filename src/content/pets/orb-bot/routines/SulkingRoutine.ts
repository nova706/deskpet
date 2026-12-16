import type { ResolvedSpot } from "../../../../scene/HabitatLayout";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class SulkingRoutine extends BaseOrbRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private sulkSide = 1;
    private tuckedIn = false;

    protected onEnter(ctx: RoutineContext): void {
        this.tuckedIn = false;
        this.activeSpot = ctx.layout.pickSpot([], "CORNER", this.activeSpot?.key);
        const pos = this.activeSpot.useStance.position;
        this.sulkSide = pos.x >= pos.y ? 1 : -1;

        this.moveToPoint(ctx, pos, { speed: 0.52, hopStyle: "NONE", timeoutSec: 3.2 });
        ctx.navigator.lookAt(this.sulkSide * 0.5, 0.25);
    }

    protected onArrived(ctx: RoutineContext): void {
        this.tuckedIn = true;
        ctx.navigator.lookAt(this.sulkSide * 1.25, 0.35)
    }

    protected onTravelUpdate(): ActivityChoreography {
        return this.choreography({ roll: this.sulkSide * 0.04 });
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        return this.choreography({
            roll: this.tuckedIn
                ? this.sulkSide * 0.08 + Math.sin(ctx.phase * 1.1) * 0.02
                : this.sulkSide * 0.04,
        });
    }

    getActivePoiId(): string | undefined {
        return this.activeSpot?.key;
    }
}
