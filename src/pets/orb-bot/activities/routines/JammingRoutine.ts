import type { HabitatPoi } from "../../../../core/models/HabitatLayout";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class JammingRoutine implements OrbActivityRoutine {
    private activePoi: HabitatPoi | null = null;
    private particleTimer = 0.8;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 0.8;
        ctx.navigator.setHopStyle("BOUNCE");
        this.activePoi = ctx.layout.pickRandom("JAM", this.activePoi?.id);
        ctx.habitat?.setTarget(this.activePoi.position, 1.1);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        ctx.navigator.lookAt(
            Math.sin(ctx.phase * 3.6) * 0.35,
            -Math.abs(Math.sin(ctx.phase * 7.2)) * 0.18,
        );

        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 0.9 + Math.random() * 0.6;
            particleToSpawn = {
                symbol: Math.random() < 0.5 ? "♪" : "♫",
                color: "#52f7b8",
            };
        }

        const beat = Math.abs(Math.sin(ctx.phase * 7.2));
        return {
            bounceY: -beat * 14 * ctx.vitality,
            roll: Math.sin(ctx.phase * 3.6) * 0.14,
            breathScale: 0,
            squash: beat > 0.88 ? 0.35 : 0,
            eyeOverride: "LOVE_SQUINT",
            particleToSpawn,
        };
    }

    getActivePoiId(): string | undefined {
        return this.activePoi?.id;
    }
}
