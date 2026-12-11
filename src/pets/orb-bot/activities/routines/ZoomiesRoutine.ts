import { ISO_STAGE } from "../../../../core/habitat/IsoProjection";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class ZoomiesRoutine implements OrbActivityRoutine {
    private dashTimer = 0;
    private particleTimer = 0.4;
    private lastSide = 1;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 0.4;
        ctx.navigator.setHopStyle("BOUNCE");
        ctx.navigator.clearLookTarget();
        this.dashToNextCorner(ctx);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        this.dashTimer -= ctx.dtSec;
        this.particleTimer -= ctx.dtSec;

        if (this.dashTimer <= 0) {
            this.dashToNextCorner(ctx);
        }

        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 0.55 + Math.random() * 0.35;
            particleToSpawn = { symbol: "✦", color: "#ffe047" };
        }

        const zipWave = Math.sin(ctx.phase * 14);
        return {
            bounceY: -Math.abs(zipWave) * 12 * ctx.vitality,
            roll: zipWave * 0.18,
            breathScale: 0,
            squash: Math.abs(zipWave) > 0.92 ? 0.4 : 0,
            eyeOverride: "HAPPY_POP",
            particleToSpawn,
        };
    }

    private dashToNextCorner(ctx: RoutineContext): void {
        this.dashTimer = 0.65 + Math.random() * 0.45;
        this.lastSide *= -1;

        const margin = 0.85;
        const midX = ISO_STAGE.GRID_W * 0.5;
        const spanX = midX - margin;
        const tgx = midX + this.lastSide * (0.45 + Math.random() * 0.55) * spanX;
        const tgy = margin + Math.random() * (ISO_STAGE.GRID_D - margin * 2);
        const tgz = 0.25 + Math.random() * 0.85;

        ctx.habitat?.setTarget({ gx: tgx, gy: tgy, gz: tgz }, 2.35);
        ctx.navigator.lookAt(this.lastSide * 0.75, 0.12);
    }
}
