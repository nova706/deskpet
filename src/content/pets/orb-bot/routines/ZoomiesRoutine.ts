import { ISO_STAGE } from "../../../../scene/IsoProjection";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class ZoomiesRoutine extends BaseOrbRoutine {
    private dashTimer = 0;
    private lastSide = 1;

    protected onEnter(ctx: RoutineContext): void {
        this.resetParticleTimer(0.4);
        ctx.navigator.setHopStyle("BOUNCE");
        ctx.navigator.clearLookTarget();
        this.dashToNextCorner(ctx);
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        this.dashTimer -= ctx.dtSec;
        if (this.dashTimer <= 0) {
            this.dashToNextCorner(ctx);
        }

        const zipWave = Math.sin(ctx.phase * 14);
        return this.choreography({
            bounceY: -Math.abs(zipWave) * 12 * ctx.vitality,
            roll: zipWave * 0.18,
            squash: Math.abs(zipWave) > 0.92 ? 0.4 : 0,
            eyeOverride: "HAPPY_POP",
            particleToSpawn: this.tickParticle(
                ctx.dtSec,
                () => 0.55 + Math.random() * 0.35,
                "✦",
                "#ffe047",
            ),
        });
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

        ctx.habitat?.setTarget({ x: tgx, y: tgy, z: tgz }, 2.35);
        ctx.navigator.lookAt(this.lastSide * 0.75, 0.12);
    }
}
