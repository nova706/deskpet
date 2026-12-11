import { ISO_STAGE } from "../../../../core/habitat/IsoProjection";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class TantrumRoutine implements OrbActivityRoutine {
    private waypointTimer = 0;
    private particleTimer = 0.5;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 0.5;
        ctx.navigator.setHopStyle("STOMP");
        this.stompToNewSpot(ctx);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        this.waypointTimer -= ctx.dtSec;
        this.particleTimer -= ctx.dtSec;

        if (this.waypointTimer <= 0) {
            this.stompToNewSpot(ctx);
        }

        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 0.75;
            particleToSpawn = { symbol: "💢", color: "#ff3b4e" };
        }

        const stomp = Math.abs(Math.sin(ctx.phase * 11));
        return {
            bounceY: -stomp * 15,
            roll: Math.sin(ctx.phase * 16) * 0.12,
            breathScale: 0,
            squash: stomp < 0.18 ? 0.85 : 0,
            eyeOverride: stomp < 0.3 ? "FLINCH" : null,
            particleToSpawn,
        };
    }

    private stompToNewSpot(ctx: RoutineContext): void {
        this.waypointTimer = 0.75 + Math.random() * 0.45;
        const margin = 0.8;
        const tgx = margin + Math.random() * (ISO_STAGE.GRID_W - margin * 2);
        const tgy = margin + Math.random() * (ISO_STAGE.GRID_D - margin * 2);
        const screenSide = (tgx - tgy) / ISO_STAGE.GRID_W;

        ctx.habitat?.setTarget({ gx: tgx, gy: tgy, gz: 0.08 }, 1.85);
        ctx.navigator.lookAt(Math.max(-1.2, Math.min(1.2, screenSide * 1.4)), 0.15);
    }
}
