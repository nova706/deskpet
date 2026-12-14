import type { HabitatSnapshot } from "../contracts/EngineSnapshot";
import type { HabitatProp, PropCollisionBox } from "../contracts/HabitatProp";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../contracts/HardwareHAL";
import type { HabitatController } from "../contracts/PetRenderer";
import type { TriggerPayload } from "../contracts/Trigger";
import type { CameraPanEvent } from "../models/TouchGestureRecognizer";
import { GESTURE_TUNING } from "../models/TouchGestureRecognizer";
import { CameraInputMapper } from "./CameraInputMapper";
import { HabitatCamera } from "./HabitatCamera";
import { ISO_STAGE, isoLocal, isoToScreen, type IsoPoint } from "./IsoProjection";
import { WorldPhysics3D } from "./WorldPhysics3D";

export class HabitatViewport implements HabitatController {
    readonly physics = new WorldPhysics3D({
        roomW: ISO_STAGE.GRID_W,
        roomD: ISO_STAGE.GRID_D,
        roomH: ISO_STAGE.WALL_HEIGHT,
        frontPlaneSum: ISO_STAGE.FRONT_GLASS_SUM,
        petRadius: 0.34 * ISO_STAGE.PET_SCALE,
        defaultZoom: ISO_STAGE.DEFAULT_ZOOM,
    });
    readonly camera = new HabitatCamera();
    readonly inputMapper = new CameraInputMapper();

    setObstacles(boxes: readonly PropCollisionBox[]): void {
        this.physics.setObstacles(boxes);
    }

    setDockProp(prop: HabitatProp | null): void {
        this.physics.setDockExemptBox(prop ? prop.getCollisionBox() : null);
    }

    setTarget(target: Partial<IsoPoint>, speedMultiplier = 1.0): void {
        this.physics.setTarget(target, speedMultiplier);
    }

    setFreeFloating(free: boolean): void {
        this.physics.setFreeFloating(free);
    }

    resumeAutoFollow(): void {
        this.camera.resumeAutoFollow();
    }

    isTouchOnPet(touchX: number, touchY: number): boolean {
        const proj = isoToScreen(
            this.physics.position,
            DISPLAY_WIDTH,
            DISPLAY_HEIGHT,
            this.camera.getX(),
            this.camera.getY(),
            this.camera.getZoom(),
        );
        const radius = 44 * ISO_STAGE.PET_SCALE * this.camera.getZoom();
        const hitRadius = Math.max(40, radius * GESTURE_TUNING.ORB_TOUCH_HIT_SCALE);
        return Math.hypot(touchX - proj.x, touchY - proj.y) <= hitRadius;
    }

    applyCrashImpulse(payload: TriggerPayload): void {
        this.physics.applyImpulse(this.inputMapper.mapCrashImpulseToWorld(payload));
    }

    enrichTouchPayload(payload: TriggerPayload | null, touchX: number, touchY: number): TriggerPayload | null {
        if (!payload) return null;
        return {
            ...payload,
            x: touchX,
            y: touchY,
            cameraX: this.camera.getX(),
            cameraY: this.camera.getY(),
            zoom: this.camera.getZoom(),
        };
    }

    handlePanEvent(panEvent: CameraPanEvent | null, dtSec: number): void {
        if (!panEvent) return;
        if (panEvent.phase === "START") {
            this.camera.beginManualPan(panEvent.x, panEvent.y);
        } else if (panEvent.phase === "MOVE") {
            this.camera.updateManualPan(panEvent.x, panEvent.y, dtSec, DISPLAY_WIDTH, DISPLAY_HEIGHT);
        } else if (panEvent.phase === "END") {
            this.camera.endManualPan();
        }
    }

    step(dtSec: number, accelX: number, accelY: number, accelZ: number, followPet: boolean): HabitatSnapshot {
        const force = this.inputMapper.mapAccelerometerToWorld(accelX, accelY, accelZ);
        this.physics.applyImpulse({ vgx: force.fx, vgy: force.fy, vgz: force.fz }, force.magnitude);
        const base = this.physics.update(dtSec);

        if (followPet) {
            const petWorld = isoLocal(base.gx, base.gy, base.gz);
            const petVel = isoLocal(base.vgx, base.vgy, base.vgz);
            this.camera.update(dtSec, petWorld.x, petWorld.y, petVel.x, petVel.y, DISPLAY_WIDTH, DISPLAY_HEIGHT);
        }

        return {
            ...base,
            cameraX: this.camera.getX(),
            cameraY: this.camera.getY(),
            zoom: this.camera.getZoom(),
        };
    }
}
