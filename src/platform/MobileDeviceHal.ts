import {
    DISPLAY_HEIGHT,
    DISPLAY_WIDTH,
    StorageHAL,
    type ButtonSample,
    type HardwareHAL,
    type ImuSample,
    type TouchSample,
} from "../contracts/HardwareHAL";
import { MicAudioAnalyzer } from "./MicAudioAnalyzer";

export class MobileDeviceHal implements HardwareHAL {
    private readonly origin = performance.now();
    private readonly activePointers = new Map<number, { x: number; y: number }>();
    private touch: TouchSample = {
        down: false,
        x: DISPLAY_WIDTH / 2,
        y: DISPLAY_HEIGHT / 2,
        fingerCount: 0,
        pinchDistance: 0,
        pinchAngle: 0,
    };

    private tiltX = 0;
    private tiltY = 0;
    private accelX = 0;
    private accelY = 0;
    private accelZ = 1;
    private shakeUntil = 0;
    private nudgeUntil = 0;

    private readonly mic = new MicAudioAnalyzer();
    private noiseLevel = 0;
    private musicDetected = false;
    private audioBands: readonly [number, number, number, number] = [0, 0, 0, 0];

    private pwrQueued = false;
    private bootQueued = false;
    private motionListening = false;
    sensorsActive = false;

    readonly storage: StorageHAL = {
        getItem: (key: string) => {
            try {
                return localStorage.getItem(key);
            } catch {
                return null;
            }
        },
        setItem: (key: string, value: string) => {
            try {
                localStorage.setItem(key, value);
            } catch {
                // Ignore private-mode or quota errors
            }
        },
        removeItem: (key: string) => {
            try {
                localStorage.removeItem(key);
            } catch {
                // Ignore storage errors
            }
        },
    };

    now(): number {
        return performance.now() - this.origin;
    }

    getBattery(): number {
        // iOS Safari does not expose navigator.getBattery() for privacy; default to 85%
        return 0.85;
    }

    isCharging(): boolean {
        return false;
    }

    getNoiseLevel(): number {
        this.sampleAudio();
        return this.noiseLevel;
    }

    isMusicDetected(): boolean {
        this.sampleAudio();
        return this.musicDetected;
    }

    getAudioBands(): readonly [number, number, number, number] {
        this.sampleAudio();
        return this.audioBands;
    }

    async enableMicrophone(): Promise<boolean> {
        return this.mic.start();
    }

    disableMicrophone(): void {
        this.mic.stop();
        this.noiseLevel = 0;
        this.musicDetected = false;
    }

    // TODO: Consider moving this to a background timer so that multiple calls to getNoiseLevel() or getAudioBands() don't re-analyze the same frame
    private sampleAudio(): void {
        if (!this.mic.isActive) return;
        const analysis = this.mic.analyze();
        this.noiseLevel = analysis.noiseLevel;
        this.musicDetected = analysis.isMusic;
        this.audioBands = analysis.bands;
    }

    pollTouch(): TouchSample {
        return { ...this.touch };
    }

    pollImu(): ImuSample {
        const t = this.now();
        return {
            tiltX: this.tiltX,
            tiltY: this.tiltY,
            accelX: this.accelX,
            accelY: this.accelY,
            accelZ: this.accelZ,
            shaken: t < this.shakeUntil,
            nudged: t < this.nudgeUntil,
        };
    }

    pollButtons(): ButtonSample {
        const sample = {
            pwrPressed: this.pwrQueued,
            bootPressed: this.bootQueued,
        };
        this.pwrQueued = false;
        this.bootQueued = false;
        return sample;
    }

    /** Must be called directly inside a user click/tap handler on iOS Safari */
    async requestPermissions(options: { enableMic?: boolean } = {}): Promise<boolean> {
        try {
            // 1. Request iOS Motion & Orientation permission
            const motionAny = DeviceMotionEvent as unknown as {
                requestPermission?: () => Promise<"granted" | "denied">;
            };
            if (typeof motionAny.requestPermission === "function") {
                const res = await motionAny.requestPermission();
                if (res !== "granted") return false;
            }

            if (!this.motionListening) {
                window.addEventListener("devicemotion", (ev) => this.handleMotion(ev));
                this.motionListening = true;
            }

            this.sensorsActive = true;

            // 2. Optional Microphone permission for clap / loud noise detection
            if (options.enableMic) {
                await this.enableMicrophone();
            }

            return true;
        } catch {
            return false;
        }
    }

    bindCanvas(canvas: HTMLCanvasElement, bootButton?: HTMLButtonElement): void {
        const toLocal = (ev: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) {
                return { x: DISPLAY_WIDTH / 2, y: DISPLAY_HEIGHT / 2 };
            }
            return {
                x: Math.max(0, Math.min(DISPLAY_WIDTH, ((ev.clientX - rect.left) / rect.width) * DISPLAY_WIDTH)),
                y: Math.max(0, Math.min(DISPLAY_HEIGHT, ((ev.clientY - rect.top) / rect.height) * DISPLAY_HEIGHT)),
            };
        };

        canvas.addEventListener("pointerdown", (ev) => {
            canvas.setPointerCapture(ev.pointerId);
            this.activePointers.set(ev.pointerId, toLocal(ev));
            this.syncTouchFromPointers();
        });

        canvas.addEventListener("pointermove", (ev) => {
            if (!this.activePointers.has(ev.pointerId)) return;
            this.activePointers.set(ev.pointerId, toLocal(ev));
            this.syncTouchFromPointers();
        });

        const release = (ev: PointerEvent) => {
            const pos = toLocal(ev);
            this.activePointers.delete(ev.pointerId);
            this.syncTouchFromPointers(pos);
        };
        canvas.addEventListener("pointerup", release);
        canvas.addEventListener("pointercancel", release);

        bootButton?.addEventListener("click", () => {
            this.bootQueued = true;
        });
    }

    private syncTouchFromPointers(lastReleasePos?: { x: number; y: number }): void {
        if (this.activePointers.size === 0) {
            this.touch = {
                down: false,
                x: lastReleasePos?.x ?? this.touch.x,
                y: lastReleasePos?.y ?? this.touch.y,
                fingerCount: 0,
                pinchDistance: 0,
                pinchAngle: 0,
            };
            return;
        }

        const iter = this.activePointers.values();
        const p1 = iter.next().value!;

        if (this.activePointers.size === 1) {
            this.touch = {
                down: true,
                x: p1.x,
                y: p1.y,
                fingerCount: 1,
                pinchDistance: 0,
                pinchAngle: 0,
            };
            return;
        }

        const p2 = iter.next().value!;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        this.touch = {
            down: true,
            x: (p1.x + p2.x) * 0.5,
            y: (p1.y + p2.y) * 0.5,
            fingerCount: 2,
            pinchDistance: Math.hypot(dx, dy),
            pinchAngle: Math.atan2(dy, dx),
        };
    }

    private handleMotion(ev: DeviceMotionEvent): void {
        const G = 9.81;
        const acc = ev.acceleration;
        const accG = ev.accelerationIncludingGravity;

        if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
            // iOS X is right (+), Y is up (+), Z is out of screen (+)
            // Flip Y so tilting/accelerating top of phone forward maps to screen -Y
            this.accelX = acc.x / G;
            this.accelY = -(acc.y / G);
            this.accelZ = 1 + acc.z / G;

            const linearMag = Math.hypot(this.accelX, this.accelY, acc.z / G);
            if (linearMag > 1.8) {
                this.shakeUntil = this.now() + 350;
            } else if (linearMag > 0.55) {
                this.nudgeUntil = this.now() + 200;
            }
        }

        if (accG && accG.x !== null && accG.y !== null) {
            this.tiltX = Math.max(-1, Math.min(1, accG.x / G));
            this.tiltY = Math.max(-1, Math.min(1, -(accG.y / G)));
        }
    }
}
