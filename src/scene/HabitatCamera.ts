import { getIsoCameraBounds, ISO_STAGE } from "./IsoProjection";

export type CameraMode = "AUTO_FOLLOW" | "MANUAL_PAN" | "IDLE_HOLD";

const CAMERA_TUNING = {
    IDLE_HOLD_SEC: 3.0,
    FOLLOW_STIFFNESS: 5.5,
    FOLLOW_DAMPING: 4.8,
    LOOK_AHEAD_FACTOR: 0.22,
    MAX_LOOK_AHEAD_PX: 32,
    PAN_INERTIA_DAMPING: 7.5,
} as const;

export class HabitatCamera {
    private editMode = false;

    private x = 0;
    private y = ((ISO_STAGE.GRID_W + ISO_STAGE.GRID_D) * 0.5) * ISO_STAGE.TILE_HALF_H;
    private vx = 0;
    private vy = 0;
    private zoom: number = ISO_STAGE.DEFAULT_ZOOM;

    private mode: CameraMode = "AUTO_FOLLOW";
    private holdTimerSec = 0;
    private isDragging = false;
    private lastDragScreenX = 0;
    private lastDragScreenY = 0;

    getX(): number {
        return this.x;
    }

    getY(): number {
        return this.y;
    }

    getZoom(): number {
        return this.zoom;
    }

    setZoom(zoom: number): void {
        this.zoom = Math.max(0.75, Math.min(1.6, zoom));
    }

    getMode(): CameraMode {
        return this.mode;
    }

    setEditMode(enabled: boolean): void {
        if (this.editMode === enabled) return;
        this.editMode = enabled;
        if (!enabled) {
            this.resumeAutoFollow();
        }
    }

    beginManualPan(screenX: number, screenY: number): void {
        this.isDragging = true;
        this.mode = "MANUAL_PAN";
        this.vx = 0;
        this.vy = 0;
        this.lastDragScreenX = screenX;
        this.lastDragScreenY = screenY;
    }

    updateManualPan(screenX: number, screenY: number, dtSec: number, viewportW: number, viewportH: number): void {
        if (!this.isDragging) {
            this.beginManualPan(screenX, screenY);
            return;
        }

        const dxWorld = -(screenX - this.lastDragScreenX) / this.zoom;
        const dyWorld = -(screenY - this.lastDragScreenY) / this.zoom;
        this.lastDragScreenX = screenX;
        this.lastDragScreenY = screenY;

        const clamped = this.clamp(this.x + dxWorld, this.y + dyWorld, viewportW, viewportH);
        this.x = clamped.x;
        this.y = clamped.y;

        if (dtSec > 0.0001) {
            this.vx += (dxWorld / dtSec - this.vx) * 0.45;
            this.vy += (dyWorld / dtSec - this.vy) * 0.45;
        }
    }

    endManualPan(): void {
        if (!this.isDragging) return;
        this.isDragging = false;
        this.mode = "IDLE_HOLD";
        this.holdTimerSec = CAMERA_TUNING.IDLE_HOLD_SEC;
    }

    resumeAutoFollow(): void {
        this.isDragging = false;
        this.mode = "AUTO_FOLLOW";
        this.holdTimerSec = 0;
    }

    focusWorldPoint(worldX: number, worldY: number, viewportW: number, viewportH: number): void {
        const bounds = getIsoCameraBounds(viewportW, viewportH, this.zoom);
        this.x = Math.max(bounds.minX, Math.min(bounds.maxX, worldX));
        this.y = Math.max(bounds.minY, Math.min(bounds.maxY, worldY));
    }

    /**
     * Updates camera toward pet's unzoomed isometric world pixel position (petWorldX, petWorldY).
     */
    update(
        dtSec: number,
        petWorldX: number,
        petWorldY: number,
        petVelX: number,
        petVelY: number,
        viewportW: number,
        viewportH: number,
    ): void {
        const step = Math.min(dtSec, 0.05);

        if (this.editMode) {
            return;
        }

        if (this.mode === "MANUAL_PAN") {
            return;
        }

        if (this.mode === "IDLE_HOLD") {
            if (Math.hypot(this.vx, this.vy) > 0.5) {
                const next = this.clamp(this.x + this.vx * step, this.y + this.vy * step, viewportW, viewportH);
                this.x = next.x;
                this.y = next.y;
                const decay = Math.exp(-CAMERA_TUNING.PAN_INERTIA_DAMPING * step);
                this.vx *= decay;
                this.vy *= decay;
            } else {
                this.vx = 0;
                this.vy = 0;
            }

            this.holdTimerSec -= step;
            if (this.holdTimerSec <= 0) {
                this.mode = "AUTO_FOLLOW";
            }
            return;
        }

        const lookX = Math.max(
            -CAMERA_TUNING.MAX_LOOK_AHEAD_PX,
            Math.min(CAMERA_TUNING.MAX_LOOK_AHEAD_PX, petVelX * CAMERA_TUNING.LOOK_AHEAD_FACTOR),
        );
        const lookY = Math.max(
            -CAMERA_TUNING.MAX_LOOK_AHEAD_PX,
            Math.min(CAMERA_TUNING.MAX_LOOK_AHEAD_PX, petVelY * CAMERA_TUNING.LOOK_AHEAD_FACTOR),
        );

        const target = this.clamp(petWorldX + lookX, petWorldY + lookY, viewportW, viewportH);

        const ax = (target.x - this.x) * CAMERA_TUNING.FOLLOW_STIFFNESS - this.vx * CAMERA_TUNING.FOLLOW_DAMPING;
        const ay = (target.y - this.y) * CAMERA_TUNING.FOLLOW_STIFFNESS - this.vy * CAMERA_TUNING.FOLLOW_DAMPING;

        this.vx += ax * step;
        this.vy += ay * step;

        const next = this.clamp(this.x + this.vx * step, this.y + this.vy * step, viewportW, viewportH);
        this.x = next.x;
        this.y = next.y;
    }

    private clamp(x: number, y: number, viewportW: number, viewportH: number): { x: number; y: number } {
        const b = getIsoCameraBounds(viewportW, viewportH, this.zoom);
        return {
            x: Math.max(b.minX, Math.min(b.maxX, x)),
            y: Math.max(b.minY, Math.min(b.maxY, y)),
        };
    }
}
