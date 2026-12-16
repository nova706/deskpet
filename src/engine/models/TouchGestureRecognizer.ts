import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type TouchSample } from "../../contracts/HardwareHAL";
import { Trigger, type TriggerPayload } from "../../contracts/Trigger";

export interface RecognizedGesture {
    trigger: Trigger;
    payload: TriggerPayload | null;
}

export interface PinchState {
    active: boolean;
    ratio: number;
    angle: number;
}

export interface CameraPanEvent {
    phase: "START" | "MOVE" | "END";
    x: number;
    y: number;
}

export const GESTURE_TUNING = {
    /** Minimum finger movement (px) on background to start manual camera panning */
    PAN_DRAG_THRESHOLD_PX: 10,
    /** Hold duration (ms) on the orb that locks into petting */
    PET_HOLD_MS: 220,
    /** Max duration (ms) for a fast flick swipe (must be <= PET_HOLD_MS so holds never swipe) */
    SWIPE_MAX_MS: 210,
    /** Minimum distance (px) for a flick swipe */
    SWIPE_MIN_DIST_PX: 42,
    /** Minimum speed (px/s) for a flick swipe */
    SWIPE_MIN_VELOCITY: 280,
    /** Max tap duration (ms) */
    TAP_MAX_MS: 220,
    /** Multi-tap knock window (ms) */
    KNOCK_WINDOW_MS: 750,
    /** Hit radius multiplier around the orb so swipes/pets near its rim register reliably */
    ORB_TOUCH_HIT_SCALE: 1.35,
} as const;

export class TouchGestureRecognizer {
    private wasDown = false;
    private startX = 0;
    private startY = 0;
    private lastX = 0;
    private lastY = 0;
    private holdMs = 0;
    private rubDistance = 0;
    private scritchTimerMs = 0;
    private startedOnOrb = false;
    private isPetting = false;
    private isPinching = false;
    private isPanning = false;

    private pinchActive = false;
    private initialPinchDistance = 0;
    private pinchRatio = 1;
    private pinchAngle = 0;

    private recentTapTimestamps: number[] = [];
    private elapsedClockMs = 0;
    private pendingPanEvent: CameraPanEvent | null = null;

    getPinchState(): PinchState {
        return {
            active: this.pinchActive,
            ratio: this.pinchRatio,
            angle: this.pinchAngle,
        };
    }

    consumePanEvent(): CameraPanEvent | null {
        const ev = this.pendingPanEvent;
        this.pendingPanEvent = null;
        return ev;
    }

    update(
        dtMs: number,
        touch: TouchSample,
        allowCameraPan = true,
        touchStartedOnOrb = false,
    ): RecognizedGesture | null {
        this.elapsedClockMs += dtMs;
        let result: RecognizedGesture | null = null;

        if (touch.down && touch.fingerCount >= 2) {
            if (this.isPanning) {
                this.isPanning = false;
                this.pendingPanEvent = { phase: "END", x: this.lastX, y: this.lastY };
            }
            if (!this.pinchActive) {
                this.pinchActive = true;
                this.isPinching = true;
                this.isPetting = false;
                this.initialPinchDistance = Math.max(12, touch.pinchDistance);
                this.pinchRatio = 1;
                this.pinchAngle = touch.pinchAngle;
            } else {
                const rawRatio = touch.pinchDistance / this.initialPinchDistance;
                this.pinchRatio = Math.max(0.55, Math.min(1.55, rawRatio));
                this.pinchAngle = touch.pinchAngle;
            }
            this.lastX = touch.x;
            this.lastY = touch.y;
        } else if (touch.down && touch.fingerCount === 1) {
            if (this.pinchActive) {
                result = this.finishPinch();
                this.lastX = touch.x;
                this.lastY = touch.y;
            } else if (!this.wasDown) {
                this.startX = touch.x;
                this.startY = touch.y;
                this.lastX = touch.x;
                this.lastY = touch.y;
                this.holdMs = 0;
                this.rubDistance = 0;
                this.scritchTimerMs = 0;
                this.startedOnOrb = touchStartedOnOrb;
                this.isPetting = false;
                this.isPinching = false;
                this.isPanning = false;
            } else if (!this.isPinching) {
                this.holdMs += dtMs;
                const moveDist = Math.hypot(touch.x - this.lastX, touch.y - this.lastY);
                this.rubDistance += moveDist;
                this.lastX = touch.x;
                this.lastY = touch.y;

                const netDist = Math.hypot(touch.x - this.startX, touch.y - this.startY);
                const isRubbing = this.rubDistance >= 24 && this.rubDistance - netDist >= 12;
                const canPanThisTouch = allowCameraPan && !this.startedOnOrb;

                if (this.isPanning) {
                    this.pendingPanEvent = { phase: "MOVE", x: touch.x, y: touch.y };
                } else if (
                    canPanThisTouch &&
                    !this.isPetting &&
                    !isRubbing &&
                    netDist >= GESTURE_TUNING.PAN_DRAG_THRESHOLD_PX
                ) {
                    // Drag started on empty background -> pan camera without triggering bot gestures
                    this.isPanning = true;
                    this.recentTapTimestamps = [];
                    this.pendingPanEvent = { phase: "START", x: touch.x, y: touch.y };
                } else if (
                    this.isPetting ||
                    this.holdMs >= GESTURE_TUNING.PET_HOLD_MS ||
                    isRubbing
                ) {
                    // Latch petting immediately so moving off the orb or lifting early never triggers a swipe
                    if (!this.isPetting) {
                        this.isPetting = true;
                        this.scritchTimerMs = 0;
                    }

                    const rate = moveDist > 1.5 ? 1.6 : 1.0;
                    this.scritchTimerMs -= dtMs * rate;

                    if (this.scritchTimerMs <= 0) {
                        this.scritchTimerMs = 420;
                        result = {
                            trigger: Trigger.PET,
                            payload: { intensity: Math.min(1, 0.4 + moveDist * 0.05) },
                        };
                    }
                }
            }
        } else if (!touch.down && this.wasDown) {
            if (this.pinchActive) {
                result = this.finishPinch();
            } else if (this.isPanning) {
                this.isPanning = false;
                this.pendingPanEvent = { phase: "END", x: this.lastX, y: this.lastY };
            } else if (!this.isPinching && !this.isPetting) {
                const dx = this.lastX - this.startX;
                const dy = this.lastY - this.startY;
                const dist = Math.hypot(dx, dy);
                const velocityPxPerSec = this.holdMs > 0 ? (dist / this.holdMs) * 1000 : 0;
                const canSwipeBot = !allowCameraPan || this.startedOnOrb;

                if (
                    canSwipeBot &&
                    this.holdMs <= GESTURE_TUNING.SWIPE_MAX_MS &&
                    dist >= GESTURE_TUNING.SWIPE_MIN_DIST_PX &&
                    velocityPxPerSec >= GESTURE_TUNING.SWIPE_MIN_VELOCITY
                ) {
                    this.recentTapTimestamps = [];
                    result = {
                        trigger: Trigger.PLAY,
                        payload: {
                            dirX: dx / dist,
                            dirY: dy / dist,
                            intensity: Math.min(1, velocityPxPerSec / 1200),
                        },
                    };
                } else if (
                    this.holdMs < GESTURE_TUNING.TAP_MAX_MS &&
                    dist < (this.startedOnOrb ? 20 : GESTURE_TUNING.PAN_DRAG_THRESHOLD_PX)
                ) {
                    const normX = (this.lastX / DISPLAY_WIDTH - 0.5) * 2;
                    const normY = (this.lastY / DISPLAY_HEIGHT - 0.5) * 2;

                    this.recentTapTimestamps = this.recentTapTimestamps.filter(
                        (t) => this.elapsedClockMs - t <= GESTURE_TUNING.KNOCK_WINDOW_MS,
                    );
                    this.recentTapTimestamps.push(this.elapsedClockMs);

                    if (this.recentTapTimestamps.length >= 3) {
                        this.recentTapTimestamps = [];
                        result = {
                            trigger: Trigger.GLASS_KNOCK,
                            payload: {
                                x: normX,
                                y: normY,
                                dirX: normX,
                                dirY: normY,
                            },
                        };
                    } else {
                        result = {
                            trigger: Trigger.NUDGE,
                            payload: {
                                x: normX,
                                y: normY,
                                dirX: normX,
                                dirY: normY,
                            },
                        };
                    }
                }
            }

            this.startedOnOrb = false;
            this.isPetting = false;
            this.isPinching = false;
            this.isPanning = false;
        }

        this.wasDown = touch.down;
        return result;
    }

    private finishPinch(): RecognizedGesture | null {
        const deformation = Math.abs(this.pinchRatio - 1);
        this.pinchActive = false;
        this.pinchRatio = 1;
        this.pinchAngle = 0;

        if (deformation > 0.2) {
            return {
                trigger: Trigger.PLAY,
                payload: { intensity: Math.min(1, deformation * 1.5) },
            };
        }
        return null;
    }
}
