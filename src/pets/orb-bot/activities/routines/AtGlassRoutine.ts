import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class AtGlassRoutine implements OrbActivityRoutine {
    enter(ctx: RoutineContext): void {
        ctx.navigator.setHopStyle("BOUNCE");
        const fx = ctx.snapshot.activity.focusX ?? 0;
        const fy = ctx.snapshot.activity.focusY ?? 0;
        ctx.habitat?.setTarget({ x: fx * 0.78, y: fy * 0.72, z: 0.94 }, 1.25);
        ctx.navigator.lookAt(fx * 0.35, fy * 0.25);
    }

    update(ctx: RoutineContext): ActivityChoreography {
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
