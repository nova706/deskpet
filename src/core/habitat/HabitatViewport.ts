import type { HabitatSnapshot } from "../contracts/EngineSnapshot";
import type { HabitatProp, PropCollisionBox } from "../contracts/HabitatProp";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../contracts/HardwareHAL";
import type { HabitatController } from "../contracts/PetRenderer";
import type { TriggerPayload } from "../contracts/Trigger";
import type { CameraPanEvent } from "../models/TouchGestureRecognizer";
import { GESTURE_TUNING } from "../models/TouchGestureRecognizer";
import { HabitatCamera } from "./HabitatCamera";
import { HabitatPhysics } from "./HabitatPhysics";
import { ISO_STAGE, isoToScreen, type IsoPoint } from "./IsoProjection";

export class HabitatViewport implements HabitatController {
    readonly physics = new HabitatPhysics();
    readonly camera = new HabitatCamera();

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
        const power = 2.4 + (payload.intensity ?? 0.7) * 2.0;
        const dx = payload.dirX ?? 0;
        const dy = payload.dirY ?? 0;
        this.physics.applyImpulse({
            vgx: (dx + dy) * 0.5 * power,
            vgy: (dy - dx) * 0.5 * power,
            vgz: (payload.dirZ ?? 0.4) * power * 0.6,
        });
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
        this.physics.processAccelerometer(accelX, accelY, accelZ);
        const base = this.physics.update(dtSec);

        if (followPet) {
            const petWorldX = (base.gx - base.gy) * ISO_STAGE.TILE_HALF_W;
            const petWorldY = (base.gx + base.gy) * ISO_STAGE.TILE_HALF_H - base.gz * ISO_STAGE.TILE_HALF_H * 2;
            const petVelX = (base.vgx - base.vgy) * ISO_STAGE.TILE_HALF_W;
            const petVelY = (base.vgx + base.vgy) * ISO_STAGE.TILE_HALF_H - base.vgz * ISO_STAGE.TILE_HALF_H * 2;
            this.camera.update(dtSec, petWorldX, petWorldY, petVelX, petVelY, DISPLAY_WIDTH, DISPLAY_HEIGHT);
        }

        return {
            ...base,
            cameraX: this.camera.getX(),
            cameraY: this.camera.getY(),
            zoom: this.camera.getZoom(),
        };
    }
}
