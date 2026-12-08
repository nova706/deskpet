import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type TouchSample } from "../contracts/HardwareHAL";
import { Trigger, type TriggerPayload } from "../contracts/Trigger";

export interface RecognizedGesture {
    trigger: Trigger;
    payload: TriggerPayload | null;
}

export interface PinchState {
    active: boolean;
    ratio: number;
    angle: number;
}

export class TouchGestureRecognizer {
    private wasDown = false;
    private startX = 0;
    private startY = 0;
    private lastX = 0;
    private lastY = 0;
    private holdMs = 0;
    private rubDistance = 0;
    private scritchTimerMs = 0;
    private isPetting = false;
    private isPinching = false;

    private pinchActive = false;
    private initialPinchDistance = 0;
    private pinchRatio = 1;
    private pinchAngle = 0;

    getPinchState(): PinchState {
        return {
            active: this.pinchActive,
            ratio: this.pinchRatio,
            angle: this.pinchAngle,
        };
    }

    update(dtMs: number, touch: TouchSample): RecognizedGesture | null {
        let result: RecognizedGesture | null = null;

        if (touch.down && touch.fingerCount >= 2) {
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
                // One of two fingers lifted: finish pinch deformation while keeping tap/swipe suppressed
                result = this.finishPinch();
                this.lastX = touch.x;
                this.lastY = touch.y;
            } else if (!this.wasDown) {
                // Finger just touched down
                this.startX = touch.x;
                this.startY = touch.y;
                this.lastX = touch.x;
                this.lastY = touch.y;
                this.holdMs = 0;
                this.rubDistance = 0;
                this.scritchTimerMs = 0;
                this.isPetting = false;
                this.isPinching = false;
            } else if (!this.isPinching) {
                // Finger is being held or dragged
                this.holdMs += dtMs;
                const moveDist = Math.hypot(touch.x - this.lastX, touch.y - this.lastY);
                this.rubDistance += moveDist;
                this.lastX = touch.x;
                this.lastY = touch.y;

                const netDist = Math.hypot(touch.x - this.startX, touch.y - this.startY);
                // Detect back-and-forth rubbing early without swallowing straight flick swipes
                const isRubbing = this.rubDistance >= 30 && this.rubDistance - netDist >= 16;

                if (this.holdMs >= 240 || isRubbing) {
                    this.isPetting = true;
                    const rate = moveDist > 1.5 ? 1.6 : 1.0;
                    this.scritchTimerMs -= dtMs * rate;

                    if (this.scritchTimerMs <= 0) {
                        this.scritchTimerMs = 450;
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
            } else if (!this.isPinching && !this.isPetting) {
                const dx = this.lastX - this.startX;
                const dy = this.lastY - this.startY;
                const dist = Math.hypot(dx, dy);
                const velocityPxPerSec = this.holdMs > 0 ? (dist / this.holdMs) * 1000 : 0;

                // Quick Swipe (Spin): fast flick over at least 45px within 340ms
                if (this.holdMs <= 340 && dist >= 45 && velocityPxPerSec >= 240) {
                    result = {
                        trigger: Trigger.PLAY,
                        payload: {
                            dirX: dx / dist,
                            dirY: dy / dist,
                            intensity: Math.min(1, velocityPxPerSec / 1200),
                        },
                    };
                } else if (this.holdMs < 240 && dist < 20) {
                    // Quick Tap (Get Attention): snap gaze toward tap location
                    result = {
                        trigger: Trigger.NUDGE,
                        payload: {
                            dirX: (this.lastX / DISPLAY_WIDTH - 0.5) * 2,
                            dirY: (this.lastY / DISPLAY_HEIGHT - 0.5) * 2,
                        },
                    };
                }
            }

            this.isPetting = false;
            this.isPinching = false;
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
