import {
    DISPLAY_HEIGHT,
    DISPLAY_WIDTH,
    type ButtonSample,
    type HardwareHAL,
    type ImuSample,
    type TouchSample,
} from "../core/contracts/HardwareHAL";

export class MobileDeviceHal implements HardwareHAL {
    private readonly origin = performance.now();
    private touch: TouchSample = { down: false, x: DISPLAY_WIDTH / 2, y: DISPLAY_HEIGHT / 2 };

    private tiltX = 0;
    private tiltY = 0;
    private accelX = 0;
    private accelY = 0;
    private accelZ = 1;
    private shakeUntil = 0;
    private nudgeUntil = 0;

    private noiseLevel = 0;
    private audioCtx: AudioContext | null = null;
    private analyser: AnalyserNode | null = null;
    private micData: Uint8Array<ArrayBuffer> | null = null;

    private pwrQueued = false;
    private bootQueued = false;
    sensorsActive = false;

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
        if (this.analyser && this.micData) {
            this.analyser.getByteTimeDomainData(this.micData);
            let sumSq = 0;
            for (let i = 0; i < this.micData.length; i++) {
                const norm = (this.micData[i] - 128) / 128;
                sumSq += norm * norm;
            }
            const rms = Math.sqrt(sumSq / this.micData.length);
            // Scale typical voice/clap RMS (0..0.35) into 0..1
            this.noiseLevel = Math.min(1, rms * 3.2);
        }
        return this.noiseLevel;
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
    async requestPermissions(): Promise<boolean> {
        try {
            // 1. Request iOS Motion & Orientation permission
            const motionAny = DeviceMotionEvent as unknown as {
                requestPermission?: () => Promise<"granted" | "denied">;
            };
            if (typeof motionAny.requestPermission === "function") {
                const res = await motionAny.requestPermission();
                if (res !== "granted") return false;
            }

            window.addEventListener("devicemotion", (ev) => this.handleMotion(ev));



            // 2. Request Microphone permission for clap / loud noise detection
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            this.audioCtx = new AudioContext();
            const source = this.audioCtx.createMediaStreamSource(stream);
            this.analyser = this.audioCtx.createAnalyser();
            this.analyser.fftSize = 256;
            this.micData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
            source.connect(this.analyser);

            this.sensorsActive = true;
            return true;
        } catch {
            return false;
        }
    }

    bindCanvas(canvas: HTMLCanvasElement, bootButton?: HTMLButtonElement): void {
        const toLocal = (ev: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            return {
                x: Math.max(0, Math.min(DISPLAY_WIDTH, ((ev.clientX - rect.left) / rect.width) * DISPLAY_WIDTH)),
                y: Math.max(0, Math.min(DISPLAY_HEIGHT, ((ev.clientY - rect.top) / rect.height) * DISPLAY_HEIGHT)),
            };
        };

        canvas.addEventListener("pointerdown", (ev) => {
            canvas.setPointerCapture(ev.pointerId);
            const { x, y } = toLocal(ev);
            this.touch = { down: true, x, y };
        });

        canvas.addEventListener("pointermove", (ev) => {
            if (!ev.buttons) return;
            const { x, y } = toLocal(ev);
            this.touch = { down: true, x, y };
        });

        const release = (ev: PointerEvent) => {
            const { x, y } = toLocal(ev);
            this.touch = { down: false, x, y };
        };
        canvas.addEventListener("pointerup", release);
        canvas.addEventListener("pointercancel", release);

        bootButton?.addEventListener("click", () => {
            this.bootQueued = true;
        });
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
