import type { HabitatSnapshot } from "../contracts/EngineSnapshot";
import type { Vec3 } from "../contracts/Grid3D";
import type { HabitatProp } from "../contracts/HabitatProp";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../contracts/HardwareHAL";
import type { HabitatController } from "../contracts/PetRenderer";
import type { TriggerPayload } from "../contracts/Trigger";
import { HabitatGrid } from "../engine/HabitatGrid";
import type { CameraPanEvent } from "../engine/models/TouchGestureRecognizer";
import { GESTURE_TUNING } from "../engine/models/TouchGestureRecognizer";
import { WorldPhysics3D } from "../engine/WorldPhysics3D";
import { CameraInputMapper } from "./CameraInputMapper";
import { HabitatCamera } from "./HabitatCamera";
import { ISO_STAGE, isoLocal, isoToScreen } from "./IsoProjection";

export class HabitatViewport implements HabitatController {
    readonly physics: WorldPhysics3D;
    readonly camera = new HabitatCamera();
    readonly inputMapper = new CameraInputMapper();

    constructor(grid: HabitatGrid = new HabitatGrid()) {
        this.physics = new WorldPhysics3D(grid);
    }

    setEditMode(enabled: boolean): void {
        this.camera.setEditMode(enabled);
    }

    focusWorldPoint(pt: Vec3): void {
        const world = isoLocal(pt.x, pt.y, pt.z);
        this.camera.focusWorldPoint(world.x, world.y, DISPLAY_WIDTH, DISPLAY_HEIGHT);
    }

    setDockProp(_prop: HabitatProp | null): void {
        // Grid BFS allows stepping directly onto the target docking cell
    }

    setTarget(target: Partial<Vec3>, speedMultiplier = 1.0): void {
        this.physics.setTarget(target, speedMultiplier);
    }

    snapToTarget(): void {
        this.physics.snapToTarget();
    }

    isAtTarget(threshold = 0.25): boolean {
        return this.physics.isAtTarget(threshold);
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
        const radius = ISO_STAGE.TILE_HALF_W * this.camera.getZoom();
        const hitRadius = Math.max(40, radius * GESTURE_TUNING.ORB_TOUCH_HIT_SCALE);
        return Math.hypot(touchX - proj.x, touchY - proj.y) <= hitRadius;
    }

    applyCrashImpulse(payload: TriggerPayload): void {
        const imp = this.inputMapper.mapCrashImpulseToWorld(payload);
        this.physics.applyImpulse({ x: imp.vgx, y: imp.vgy, z: imp.vgz });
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

    step(dtSec: number, accelX: number, accelY: number, accelZ: number): HabitatSnapshot {
        const force = this.inputMapper.mapAccelerometerToWorld(accelX, accelY, accelZ);
        this.physics.applyImpulse({ x: force.fx, y: force.fy, z: force.fz }, force.magnitude);
        const base = this.physics.update(dtSec);

        const petWorld = isoLocal(base.gx, base.gy, base.gz);
        const petVel = isoLocal(base.vgx, base.vgy, base.vgz);
        this.camera.update(dtSec, petWorld.x, petWorld.y, petVel.x, petVel.y, DISPLAY_WIDTH, DISPLAY_HEIGHT);

        return {
            ...base,
            cameraX: this.camera.getX(),
            cameraY: this.camera.getY(),
            zoom: this.camera.getZoom(),
        };
    }
}
