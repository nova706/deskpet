import { BedProp } from "../../../../props/BedProp";
import { ChargerProp } from "../../../../props/ChargerProp";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import { PropDockingSequencer } from "../../render/OrbLocomotion";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class SleepingRoutine implements OrbActivityRoutine {
    private readonly docker = new PropDockingSequencer();
    private particleTimer = 1.0;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 1.0;
        ctx.navigator.setHopStyle("NONE");
        const spot = ctx.layout.pickSpot([BedProp, ChargerProp], "SLEEP", this.docker.currentSpot?.key);
        this.docker.start(ctx, spot, { approachSpeed: 0.65, dockSpeed: 0.48, turnDurationSec: 0.45 });
    }

    isDockedAtProp(): boolean {
        return this.docker.isDocked;
    }

    update(ctx: RoutineContext): ActivityChoreography {
        if (!this.docker.update(ctx)) {
            return {
                bounceY: 0,
                roll: Math.sin(ctx.phase * 1.5) * 0.03,
                breathScale: 0,
                squash: 0,
                eyeOverride: "GROGGY_WAKE",
                particleToSpawn: null,
            };
        }

        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.5 + Math.random() * 0.9;
            particleToSpawn = { symbol: "z", color: "#7b68ee" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.0) * 1.6,
            roll: Math.sin(ctx.phase * 1.3) * 0.03,
            breathScale: Math.sin(ctx.phase * 2.0) * 0.025,
            squash: 0,
            eyeOverride: "SLEEPING",
            particleToSpawn,
        };
    }

    getActivePoiId(): string | undefined {
        return this.docker.currentSpot?.key;
    }
}
