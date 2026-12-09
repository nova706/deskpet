import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class AtGlassRoutine implements OrbActivityRoutine {
    private arrived = false;
    private travelElapsed = 0;

    enter(ctx: RoutineContext): void {
        this.arrived = false;
        this.travelElapsed = 0;
        ctx.navigator.setHopStyle("BOUNCE");
        const fx = ctx.snapshot.activity.focusX ?? 0;
        const fy = ctx.snapshot.activity.focusY ?? 0;
        const worldX = ctx.snapshot.habitat.cameraX + fx * 0.78;
        ctx.habitat?.setTarget({ x: worldX, y: fy * 0.72, z: 0.94 }, 1.3);
        ctx.navigator.lookAt(fx * 0.35, fy * 0.25);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        if (!this.arrived) {
            this.travelElapsed += ctx.dtSec;
            if (ctx.isAtTarget(0.13) || this.travelElapsed > 2.2) {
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
