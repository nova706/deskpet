import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class ZoomiesRoutine implements OrbActivityRoutine {
    private dashTimer = 0;
    private particleTimer = 0.4;
    private lastSide = 1;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 0.4;
        ctx.navigator.setHopStyle("BOUNCE");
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
        const tx = this.lastSide * (0.65 + Math.random() * 0.25);
        const ty = (Math.random() * 2 - 1) * 0.72;
        const tz = 0.18 + Math.random() * 0.74;

        ctx.habitat?.setTarget({ x: tx, y: ty, z: tz }, 2.35);
        ctx.navigator.lookAt(tx * 0.9, ty * 0.45);
    }
}
