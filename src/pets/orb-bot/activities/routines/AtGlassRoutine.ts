import { DISPLAY_WIDTH } from "../../../../core/contracts/HardwareHAL";
import { ISO_STAGE } from "../../../../core/habitat/IsoProjection";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class AtGlassRoutine implements OrbActivityRoutine {
    private arrived = false;
    private travelElapsed = 0;

    enter(ctx: RoutineContext): void {
        this.arrived = false;
        this.travelElapsed = 0;
        ctx.navigator.setHopStyle("BOUNCE");

        const tapX = ctx.snapshot.activity.focusX ?? DISPLAY_WIDTH * 0.5;
        const normX = Math.max(-1, Math.min(1, (tapX / DISPLAY_WIDTH - 0.5) * 2));

        // Position directly behind the horizontal front glass cutoff (gx + gy = FRONT_GLASS_SUM - 0.55)
        const targetSum = ISO_STAGE.FRONT_GLASS_SUM - 0.55;
        const halfSum = targetSum * 0.5;
        const shift = normX * 1.45;
        const gx = Math.max(1.2, Math.min(ISO_STAGE.GRID_W - 0.8, halfSum + shift));
        const gy = Math.max(1.2, Math.min(ISO_STAGE.GRID_D - 0.8, halfSum - shift));

        ctx.habitat?.setTarget({ gx, gy, gz: 1.15 }, 1.35);
        ctx.navigator.lookAt(normX * 0.35, -0.08);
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
                    eyeOverride: "CURIOUS",
                    particleToSpawn: null,
                };
            }
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.8) * 3.0,
            roll: Math.sin(ctx.phase * 1.4) * 0.11,
            breathScale: 0,
            squash: 0,
            eyeOverride: "CURIOUS",
            particleToSpawn: null,
        };
    }
}
