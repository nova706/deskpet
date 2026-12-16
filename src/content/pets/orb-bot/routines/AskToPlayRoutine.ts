import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../../../contracts/HardwareHAL";
import { CameraInputMapper } from "../../../../scene/CameraInputMapper";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class AskToPlayRoutine extends BaseOrbRoutine {
    private readonly inputMapper = new CameraInputMapper();

    protected onEnter(ctx: RoutineContext): void {
        this.resetParticleTimer(0.6);
        const hab = ctx.snapshot.habitat;
        const frontSpot = this.inputMapper.mapScreenTapToFloor(
            DISPLAY_WIDTH * 0.5,
            DISPLAY_HEIGHT * 0.68,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            0.8,
        );
        this.moveToPoint(ctx, { x: frontSpot.x, y: frontSpot.y, z: 0.65 }, {
            speed: 1.4,
            hopStyle: "BOUNCE",
            undock: false,
        });
        ctx.navigator.lookAt(0, -0.08);
    }

    protected onTravelUpdate(): ActivityChoreography {
        return this.choreography({ eyeOverride: "HAPPY_POP" });
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        const hopWave = Math.max(0, Math.sin(ctx.phase * 5.2));
        return this.choreography({
            bounceY: -Math.pow(hopWave, 2) * 14 * ctx.vitality,
            squash: hopWave < 0.12 ? 0.35 : 0,
            eyeOverride: "HAPPY_POP",
            particleToSpawn: this.tickParticle(ctx.dtSec, 1.6, "★", "#ffe047"),
        });
    }
}
