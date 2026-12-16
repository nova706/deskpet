import { Vec3 } from "../contracts/Grid3D";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../contracts/HardwareHAL";
import type { TriggerPayload } from "../contracts/Trigger";
import { screenTapToFloorPoint } from "./IsoProjection";

export interface WorldForce3D {
    readonly fx: number;
    readonly fy: number;
    readonly fz: number;
    readonly magnitude: number;
}

export interface WorldImpulse3D {
    readonly vgx: number;
    readonly vgy: number;
    readonly vgz: number;
}

export class CameraInputMapper {
    private baselineGravity: { x: number; y: number; z: number } | null = null;

    constructor(
        private readonly accelSensitivity = 3.2,
        private readonly gravityFilterAlpha = 0.08,
    ) {}

    /**
     * Converts raw device accelerometer readings (screen-aligned) into 3D world forces
     * aligned to the 2.5D isometric camera perspective.
     */
    mapAccelerometerToWorld(rawX: number, rawY: number, rawZ: number): WorldForce3D {
        if (this.baselineGravity === null) {
            this.baselineGravity = { x: rawX, y: rawY, z: rawZ };
            return { fx: 0, fy: 0, fz: 0, magnitude: 0 };
        }

        const alpha = this.gravityFilterAlpha;
        const deltaX = rawX - this.baselineGravity.x;
        const deltaY = rawY - this.baselineGravity.y;
        const deltaZ = rawZ - this.baselineGravity.z;

        this.baselineGravity.x += deltaX * alpha;
        this.baselineGravity.y += deltaY * alpha;
        this.baselineGravity.z += deltaZ * alpha;

        const deadzone = 0.05;
        const sx = Math.abs(deltaX) > deadzone ? -deltaX : 0;
        const sy = Math.abs(deltaY) > deadzone ? -deltaY : 0;
        const sz = Math.abs(deltaZ) > deadzone ? -deltaZ : 0;

        const sens = this.accelSensitivity;
        const fx = (sx * 0.707 + sy * 0.707) * sens * 0.35;
        const fy = (-sx * 0.707 + sy * 0.707) * sens * 0.35;
        const fz = sz * sens * 0.30;

        return {
            fx,
            fy,
            fz,
            magnitude: Math.hypot(sx, sy, sz),
        };
    }

    /**
     * Converts a 2D screen-space swipe/shake impulse into a 3D world velocity impulse.
     */
    mapCrashImpulseToWorld(payload: TriggerPayload): WorldImpulse3D {
        const power = 2.4 + (payload.intensity ?? 0.7) * 2.0;
        const dx = payload.dirX ?? 0;
        const dy = payload.dirY ?? 0;
        return {
            vgx: (dx + dy) * 0.5 * power,
            vgy: (dy - dx) * 0.5 * power,
            vgz: (payload.dirZ ?? 0.4) * power * 0.6,
        };
    }

    /**
     * Projects a 2D screen tap onto a clamped walkable 3D floor point.
     */
    mapScreenTapToFloor(
        screenX: number,
        screenY: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
        margin = 0.85,
    ): Vec3 {
        return screenTapToFloorPoint(
            screenX,
            screenY,
            DISPLAY_WIDTH,
            DISPLAY_HEIGHT,
            cameraX,
            cameraY,
            margin,
            zoom,
        );
    }
}
