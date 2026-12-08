import type { TouchSample } from "../contracts/HardwareHAL";
import { Trigger, type TriggerPayload } from "../contracts/Trigger";

export interface RecognizedGesture {
    trigger: Trigger;
    payload: TriggerPayload | null;
}

export class TouchGestureRecognizer {
    private wasDown = false;
    private startX = 0;
    private startY = 0;
    private lastX = 0;
    private lastY = 0;
    private holdMs = 0;
    private scritchTimerMs = 0;
    private isPetting = false;

    update(dtMs: number, touch: TouchSample): RecognizedGesture | null {
        let result: RecognizedGesture | null = null;

        if (touch.down && !this.wasDown) {
            // Finger just touched down
            this.startX = touch.x;
            this.startY = touch.y;
            this.lastX = touch.x;
            this.lastY = touch.y;
            this.holdMs = 0;
            this.scritchTimerMs = 260; // Wait briefly to see if this becomes a swipe
            this.isPetting = false;
        } else if (touch.down && this.wasDown) {
            // Finger is being held or dragged
            this.holdMs += dtMs;
            const moveDist = Math.hypot(touch.x - this.lastX, touch.y - this.lastY);
            this.lastX = touch.x;
            this.lastY = touch.y;

            // Once held past 260ms, treat sustained contact/rubbing as ongoing petting
            if (this.holdMs >= 260) {
                this.isPetting = true;
                // Rubbing motion builds scritches faster than holding completely still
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
        } else if (!touch.down && this.wasDown) {
            // Finger just lifted
            const dx = this.lastX - this.startX;
            const dy = this.lastY - this.startY;
            const dist = Math.hypot(dx, dy);
            const velocityPxPerSec = this.holdMs > 0 ? (dist / this.holdMs) * 1000 : 0;

            // Clear swipe: fast flick over at least 45px within 340ms
            if (!this.isPetting && this.holdMs <= 340 && dist >= 45 && velocityPxPerSec >= 240) {
                result = {
                    trigger: Trigger.PLAY,
                    payload: {
                        dirX: dx / dist,
                        dirY: dy / dist,
                        intensity: Math.min(1, velocityPxPerSec / 1200),
                    },
                };
            } else if (!this.isPetting && dist < 25) {
                // Quick single tap counts as a gentle pat
                result = {
                    trigger: Trigger.PET,
                    payload: { intensity: 0.5 },
                };
            }

            this.isPetting = false;
        }

        this.wasDown = touch.down;
        return result;
    }
}
