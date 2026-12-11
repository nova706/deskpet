import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../../../core/contracts/HardwareHAL";
import { screenTapToFloorPoint } from "../../../../core/habitat/IsoProjection";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class AskToPlayRoutine implements OrbActivityRoutine {
    private particleTimer = 0.6;
    private arrived = false;
    private travelElapsed = 0;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 0.6;
        this.arrived = false;
        this.travelElapsed = 0;
        ctx.navigator.setHopStyle("BOUNCE");

        const hab = ctx.snapshot.habitat;
        const frontSpot = screenTapToFloorPoint(
            DISPLAY_WIDTH * 0.5,
            DISPLAY_HEIGHT * 0.68,
            DISPLAY_WIDTH,
            DISPLAY_HEIGHT,
            hab.cameraX,
            hab.cameraY,
            0.8,
            hab.zoom,
        );
        ctx.habitat?.setTarget({ gx: frontSpot.gx, gy: frontSpot.gy, gz: 0.65 }, 1.4);
        ctx.navigator.lookAt(0, -0.08);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        if (!this.arrived) {
            this.travelElapsed += ctx.dtSec;
            if (ctx.isAtTarget(0.28) || this.travelElapsed > 2.2) {
                this.arrived = true;
            } else {
                return {
                    bounceY: 0,
                    roll: 0,
                    breathScale: 0,
                    squash: 0,
                    eyeOverride: "HAPPY_POP",
                    particleToSpawn: null,
                };
            }
        }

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
