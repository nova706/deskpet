import { ResolvedSpot } from "../../../../core/habitat/HabitatLayout";
import { BedProp } from "../../../../props/BedProp";
import { ChargerProp } from "../../../../props/ChargerProp";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class SleepingRoutine implements OrbActivityRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private particleTimer = 1.0;
    private settled = false;
    private travelElapsed = 0;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 1.0;
        this.settled = false;
        this.travelElapsed = 0;
        ctx.navigator.setHopStyle("NONE");
        this.activeSpot = ctx.layout.pickSpot([BedProp, ChargerProp], "SLEEP", this.activeSpot?.key);
        ctx.habitat?.setTarget(this.activeSpot.position, 0.55);
        ctx.navigator.lookAt(this.activeSpot.position.x * 0.8, 0.25);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        if (!this.settled) {
            this.travelElapsed += ctx.dtSec;
            if (ctx.isAtTarget(0.12) || this.travelElapsed > 3.2) {
                this.settled = true;
                const look = this.activeSpot?.lookAt ?? { yaw: 0, pitch: 0.22 };
                ctx.navigator.lookAt(look.yaw, look.pitch);
            } else {
                // Drowsily heading to the nest before closing eyes
                return {
                    bounceY: 0,
                    roll: Math.sin(ctx.phase * 1.5) * 0.03,
                    breathScale: 0,
                    squash: 0,
                    eyeOverride: "GROGGY_WAKE",
                    particleToSpawn: null,
                };
            }
        }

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
        return this.activeSpot?.key;
    }
}
