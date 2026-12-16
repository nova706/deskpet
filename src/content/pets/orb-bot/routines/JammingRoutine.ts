import { ArcadeProp } from "../../../props/ArcadeProp";
import { SpeakersProp } from "../../../props/SpeakersProp";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class JammingRoutine extends BaseOrbRoutine {
    protected onEnter(ctx: RoutineContext): void {
        this.resetParticleTimer(0.8);
        const spot = ctx.layout.pickSpot([SpeakersProp, ArcadeProp], "ANY", this.docker.currentSpot?.key);
        this.dockAtSpot(ctx, spot, { hopStyle: "BOUNCE", approachSpeed: 1.15 });
    }

    protected onTravelUpdate(ctx: RoutineContext): ActivityChoreography {
        return this.choreography({
            roll: Math.sin(ctx.phase * 4.0) * 0.07,
            eyeOverride: "HAPPY_POP",
        });
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        ctx.navigator.lookAt(
            Math.sin(ctx.phase * 3.6) * 0.35,
            -Math.abs(Math.sin(ctx.phase * 7.2)) * 0.18,
        );

        const beat = Math.abs(Math.sin(ctx.phase * 7.2));
        return this.choreography({
            bounceY: -beat * 14 * ctx.vitality,
            roll: Math.sin(ctx.phase * 3.6) * 0.14,
            squash: beat > 0.88 ? 0.35 : 0,
            eyeOverride: "LOVE_SQUINT",
            particleToSpawn: this.tickParticle(
                ctx.dtSec,
                () => 0.9 + Math.random() * 0.6,
                () => (Math.random() < 0.5 ? "♪" : "♫"),
                "#52f7b8",
            ),
        });
    }
}
