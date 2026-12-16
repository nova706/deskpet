import { BedProp } from "../../../props/BedProp";
import { ChargerProp } from "../../../props/ChargerProp";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import { RoutineContext } from "./OrbActivityRoutine";

export class SleepingRoutine extends BaseOrbRoutine {
    protected onEnter(ctx: RoutineContext): void {
        this.resetParticleTimer(1.0);
        const spot = ctx.layout.pickSpot([BedProp, ChargerProp], "ANY", this.docker.currentSpot?.key);
        this.dockAtSpot(ctx, spot, {
            hopStyle: "NONE",
            approachSpeed: 0.65,
            dockSpeed: 0.48,
        });
    }

    protected onTravelUpdate(ctx: RoutineContext): ActivityChoreography {
        return this.choreography({
            roll: Math.sin(ctx.phase * 1.5) * 0.03,
            eyeOverride: "GROGGY_WAKE",
        });
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        return this.choreography({
            bounceY: Math.sin(ctx.phase * 2.0) * 1.6,
            roll: Math.sin(ctx.phase * 1.3) * 0.03,
            breathScale: Math.sin(ctx.phase * 2.0) * 0.025,
            eyeOverride: "SLEEPING",
            particleToSpawn: this.tickParticle(
                ctx.dtSec,
                () => 1.5 + Math.random() * 0.9,
                "z",
                "#7b68ee",
            ),
        });
    }
}
