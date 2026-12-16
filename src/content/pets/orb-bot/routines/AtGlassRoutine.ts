import { DISPLAY_WIDTH } from "../../../../contracts/HardwareHAL";
import { ISO_STAGE } from "../../../../scene/IsoProjection";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class AtGlassRoutine extends BaseOrbRoutine {
    protected onEnter(ctx: RoutineContext): void {
        const tapX = ctx.snapshot.activity.focusX ?? DISPLAY_WIDTH * 0.5;
        const normX = Math.max(-1, Math.min(1, (tapX / DISPLAY_WIDTH - 0.5) * 2));

        const targetSum = ISO_STAGE.FRONT_GLASS_SUM - 0.55;
        const halfSum = targetSum * 0.5;
        const shift = normX * 1.45;
        const x = Math.max(1.2, Math.min(ISO_STAGE.GRID_W - 0.8, halfSum + shift));
        const y = Math.max(1.2, Math.min(ISO_STAGE.GRID_D - 0.8, halfSum - shift));

        this.moveToPoint(ctx, { x, y, z: 1.15 }, {
            speed: 1.35,
            hopStyle: "BOUNCE",
            undock: false,
        });
        ctx.navigator.lookAt(normX * 0.35, -0.08);
    }

    protected onTravelUpdate(): ActivityChoreography {
        return this.choreography({ eyeOverride: "CURIOUS" });
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        return this.choreography({
            bounceY: Math.sin(ctx.phase * 2.8) * 3.0,
            roll: Math.sin(ctx.phase * 1.4) * 0.11,
            eyeOverride: "CURIOUS",
        });
    }
}
