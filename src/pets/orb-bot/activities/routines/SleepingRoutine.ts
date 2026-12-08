import type { HabitatPoi } from "../../../../core/models/HabitatLayout";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class SleepingRoutine implements OrbActivityRoutine {
    private activePoi: HabitatPoi | null = null;
    private particleTimer = 1.0;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 1.0;
        ctx.navigator.setHopStyle("NONE");
        this.activePoi = ctx.layout.pickRandom("SLEEP", this.activePoi?.id);
        ctx.habitat?.setTarget(this.activePoi.position, 0.52);
        const look = this.activePoi.lookAt ?? { yaw: 0, pitch: 0.22 };
        ctx.navigator.lookAt(look.yaw, look.pitch);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.5 + Math.random() * 0.9;
            particleToSpawn = { symbol: "z", color: "#7b68ee" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.0) * 2.0,
            roll: Math.sin(ctx.phase * 1.3) * 0.04,
            breathScale: Math.sin(ctx.phase * 2.0) * 0.025,
            squash: 0,
            eyeOverride: "SLEEPING",
            particleToSpawn,
        };
    }

    getActivePoiId(): string | undefined {
        return this.activePoi?.id;
    }
}
