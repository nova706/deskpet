import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class AskToPlayRoutine implements OrbActivityRoutine {
    private particleTimer = 0.6;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 0.6;
        ctx.navigator.setHopStyle("BOUNCE");
        const fx = ctx.snapshot.activity.focusX ?? 0;
        const fy = ctx.snapshot.activity.focusY ?? -0.05;
        ctx.habitat?.setTarget({ x: fx * 0.55, y: fy * 0.45, z: 0.92 }, 1.35);
        ctx.navigator.lookAt(0, -0.08);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.6;
            particleToSpawn = { symbol: "★", color: "#ffe047" };
        }

        const hopWave = Math.max(0, Math.sin(ctx.phase * 5.2));
        return {
            bounceY: -Math.pow(hopWave, 2) * 14 * ctx.vitality,
            roll: 0,
            breathScale: 0,
            squash: hopWave < 0.12 ? 0.35 : 0,
            eyeOverride: "HAPPY_POP",
            particleToSpawn,
        };
    }
}
