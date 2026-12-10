import { DISPLAY_WIDTH } from "../contracts/HardwareHAL";
import { HABITAT_STAGE } from "../habitat/HabitatLayout";

export type CameraMode = "AUTO_FOLLOW" | "MANUAL_PAN" | "IDLE_HOLD";

export const CAMERA_TUNING = {
    /** Seconds to hold camera position after manual pan release before returning to auto-follow */
    IDLE_HOLD_SEC: 3.0,
    /** Auto-follow spring stiffness */
    FOLLOW_STIFFNESS: 5.5,
    /** Auto-follow damping */
    FOLLOW_DAMPING: 4.8,
    /** Velocity look-ahead multiplier during auto-follow */
    LOOK_AHEAD_FACTOR: 0.25,
    /** Maximum world-unit look-ahead offset */
    MAX_LOOK_AHEAD: 0.35,
    /** Inertia decay rate after releasing a manual pan */
    PAN_INERTIA_DAMPING: 7.5,
    /** Reference depth plane (0..1) for 1:1 finger-to-world pan tracking */
    PAN_REFERENCE_Z: 0.65,
} as const;

export class HabitatCamera {
    private x = 0;
    private vx = 0;
    private mode: CameraMode = "AUTO_FOLLOW";
    private holdTimerSec = 0;
    private isDragging = false;
    private lastDragScreenX = 0;

    getX(): number {
        return this.x;
    }

    getMode(): CameraMode {
        return this.mode;
    }

    getMaxCameraX(): number {
        const viewportHalfWorld = 1 / HABITAT_STAGE.VIEWPORT_FILL;
        return Math.max(0, HABITAT_STAGE.ROOM_HALF_WIDTH - viewportHalfWorld);
    }

    beginManualPan(screenX: number): void {
        this.isDragging = true;
        this.mode = "MANUAL_PAN";
        this.vx = 0;
        this.lastDragScreenX = screenX;
    }

    updateManualPan(screenX: number, dtSec: number): void {
        if (!this.isDragging) {
            this.beginManualPan(screenX);
            return;
        }

        const dxPx = screenX - this.lastDragScreenX;
        this.lastDragScreenX = screenX;

        const spreadSpan = 1 - HABITAT_STAGE.BACK_WALL_SPREAD;
        const refSpread = HABITAT_STAGE.BACK_WALL_SPREAD + CAMERA_TUNING.PAN_REFERENCE_Z * spreadSpan;
        const pxPerWorldUnit = (DISPLAY_WIDTH * 0.5) * HABITAT_STAGE.VIEWPORT_FILL * refSpread;

        const deltaWorldX = -dxPx / pxPerWorldUnit;
        this.x = this.clampX(this.x + deltaWorldX);

        if (dtSec > 0.0001) {
            const instantVx = deltaWorldX / dtSec;
            this.vx += (instantVx - this.vx) * 0.45;
        }
    }

    endManualPan(): void {
        if (!this.isDragging) return;
        this.isDragging = false;
        this.mode = "IDLE_HOLD";
        this.holdTimerSec = CAMERA_TUNING.IDLE_HOLD_SEC;
    }

    /** Immediately return to following the orb (e.g. on glass knock or mini-game start) */
    resumeAutoFollow(): void {
        this.isDragging = false;
        this.mode = "AUTO_FOLLOW";
        this.holdTimerSec = 0;
    }

    update(dtSec: number, orbX: number, orbVx: number): void {
        const step = Math.min(dtSec, 0.05);
        const maxCam = this.getMaxCameraX();

        if (this.mode === "MANUAL_PAN") {
            return;
        }

        if (this.mode === "IDLE_HOLD") {
            // Apply brief inertia glide after finger lift
            if (Math.abs(this.vx) > 0.005) {
                this.x = this.clampX(this.x + this.vx * step);
                this.vx *= Math.exp(-CAMERA_TUNING.PAN_INERTIA_DAMPING * step);
            } else {
                this.vx = 0;
            }

            this.holdTimerSec -= step;
            if (this.holdTimerSec <= 0) {
                this.mode = "AUTO_FOLLOW";
            }
            return;
        }

        // AUTO_FOLLOW mode
        const lookAhead = Math.max(
            -CAMERA_TUNING.MAX_LOOK_AHEAD,
            Math.min(CAMERA_TUNING.MAX_LOOK_AHEAD, orbVx * CAMERA_TUNING.LOOK_AHEAD_FACTOR),
        );
        const desiredX = Math.max(-maxCam, Math.min(maxCam, orbX + lookAhead));

        const ax =
            (desiredX - this.x) * CAMERA_TUNING.FOLLOW_STIFFNESS -
            this.vx * CAMERA_TUNING.FOLLOW_DAMPING;
        this.vx += ax * step;
        this.x += this.vx * step;

        if (this.x < -maxCam) {
            this.x = -maxCam;
            this.vx = 0;
        } else if (this.x > maxCam) {
            this.x = maxCam;
            this.vx = 0;
        }
    }

    private clampX(val: number): number {
        const maxCam = this.getMaxCameraX();
        return Math.max(-maxCam, Math.min(maxCam, val));
    }
}
