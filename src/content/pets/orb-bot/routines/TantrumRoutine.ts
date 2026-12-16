import { ISO_STAGE } from "../../../../scene/IsoProjection";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class TantrumRoutine extends BaseOrbRoutine {
    private waypointTimer = 0;

    protected onEnter(ctx: RoutineContext): void {
        this.resetParticleTimer(0.5);
        ctx.navigator.setHopStyle("STOMP");
        this.stompToNewSpot(ctx);
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        this.waypointTimer -= ctx.dtSec;
        if (this.waypointTimer <= 0) {
            this.stompToNewSpot(ctx);
        }

        const stomp = Math.abs(Math.sin(ctx.phase * 11));
        return this.choreography({
            bounceY: -stomp * 15,
            roll: Math.sin(ctx.phase * 16) * 0.12,
            squash: stomp < 0.18 ? 0.85 : 0,
            eyeOverride: stomp < 0.3 ? "FLINCH" : null,
            particleToSpawn: this.tickParticle(ctx.dtSec, 0.75, "💢", "#ff3b4e"),
        });
    }

    private stompToNewSpot(ctx: RoutineContext): void {
        this.waypointTimer = 0.75 + Math.random() * 0.45;
        const margin = 0.8;
        const tgx = margin + Math.random() * (ISO_STAGE.GRID_W - margin * 2);
        const tgy = margin + Math.random() * (ISO_STAGE.GRID_D - margin * 2);
        const screenSide = (tgx - tgy) / ISO_STAGE.GRID_W;

        ctx.habitat?.setTarget({ x: tgx, y: tgy, z: 0.08 }, 1.85);
        ctx.navigator.lookAt(Math.max(-1.2, Math.min(1.2, screenSide * 1.4)), 0.15);
    }
}
