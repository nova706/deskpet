import {
    DISPLAY_HEIGHT,
    DISPLAY_WIDTH,
    type ButtonSample,
    type HardwareHAL,
    type ImuSample,
    type TouchSample,
} from "../core/contracts/HardwareHAL";

export class BrowserHal implements HardwareHAL {
    battery = 0.82;
    charging = false;
    noiseLevel = 0;
    timeScale = 1;
    accelX = 0;
    accelY = 0;
    accelZ = 1;
    private scenarioTimer: number | null = null;

    private readonly origin = performance.now();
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
    private shakeUntil = 0;
    private nudgeUntil = 0;
    private pwrQueued = false;
    private bootQueued = false;
    private micStream: MediaStream | null = null;
    private micSource: MediaStreamAudioSourceNode | null = null;
    private audioCtx: AudioContext | null = null;
    private analyser: AnalyserNode | null = null;
    private micData: Uint8Array<ArrayBuffer> | null = null;
    micActive = false;

    now(): number {
        return (performance.now() - this.origin) * this.timeScale;
    }

    getBattery(): number {
        return this.battery;
    }

    isCharging(): boolean {
        return this.charging;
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
            this.noiseLevel = Math.min(1, rms * 3.2);
        }
        return this.noiseLevel;
    }

    async enableMicrophone(): Promise<boolean> {
        if (this.analyser) return true;
        if (!navigator.mediaDevices?.getUserMedia) return false;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
                video: false,
            });
            this.micStream = stream;
            this.audioCtx = new AudioContext();
            this.micSource = this.audioCtx.createMediaStreamSource(stream);
            this.analyser = this.audioCtx.createAnalyser();
            this.analyser.fftSize = 256;
            this.micData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
            this.micSource.connect(this.analyser);
            this.micActive = true;
            return true;
        } catch {
            this.disableMicrophone();
            return false;
        }
    }

    disableMicrophone(): void {
        this.micSource?.disconnect();
        this.micStream?.getTracks().forEach((track) => track.stop());
        void this.audioCtx?.close().catch(() => { });
        this.micSource = null;
        this.micStream = null;
        this.audioCtx = null;
        this.analyser = null;
        this.micData = null;
        this.micActive = false;
        this.noiseLevel = 0;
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

    setTouch(
        down: boolean,
        x: number,
        y: number,
        fingerCount = down ? 1 : 0,
        pinchDistance = 0,
        pinchAngle = 0,
    ): void {
        this.touch = {
            down,
            x: Math.max(0, Math.min(DISPLAY_WIDTH, x)),
            y: Math.max(0, Math.min(DISPLAY_HEIGHT, y)),
            fingerCount: down ? fingerCount : 0,
            pinchDistance: down && fingerCount >= 2 ? pinchDistance : 0,
            pinchAngle: down && fingerCount >= 2 ? pinchAngle : 0,
        };
    }

    setTilt(x: number, y: number): void {
        this.tiltX = Math.max(-1, Math.min(1, x));
        this.tiltY = Math.max(-1, Math.min(1, y));
    }

    shake(durationMs = 400): void {
        this.shakeUntil = this.now() + durationMs;
    }

    nudge(durationMs = 250): void {
        this.nudgeUntil = this.now() + durationMs;
    }

    pressPwr(): void {
        this.pwrQueued = true;
    }

    pressBoot(): void {
        this.bootQueued = true;
    }

    bindCanvasAndKeys(
        canvas: HTMLCanvasElement,
        pwrButton: HTMLButtonElement,
        bootButton: HTMLButtonElement,
    ): void {
        const toLocal = (ev: PointerEvent) => {
            const rect = canvas.getBoundingClientRect();
            return {
                x: Math.max(0, Math.min(DISPLAY_WIDTH, ((ev.clientX - rect.left) / rect.width) * DISPLAY_WIDTH)),
                y: Math.max(0, Math.min(DISPLAY_HEIGHT, ((ev.clientY - rect.top) / rect.height) * DISPLAY_HEIGHT)),
            };
        };

        const applyPointer = (ev: PointerEvent, down: boolean) => {
            const { x, y } = toLocal(ev);
            if (down && ev.shiftKey) {
                const cx = DISPLAY_WIDTH / 2;
                const cy = DISPLAY_HEIGHT / 2;
                const dx = x - cx;
                const dy = y - cy;
                const dist = Math.max(20, Math.hypot(dx, dy) * 2);
                const angle = Math.atan2(dy, dx);
                this.setTouch(true, cx, cy, 2, dist, angle);
            } else {
                this.setTouch(down, x, y);
            }
        };

        canvas.addEventListener("pointerdown", (ev) => {
            canvas.setPointerCapture(ev.pointerId);
            applyPointer(ev, true);
        });

        canvas.addEventListener("pointermove", (ev) => {
            if (!ev.buttons) return;
            applyPointer(ev, true);
        });

        const release = (ev: PointerEvent) => {
            applyPointer(ev, false);
        };
        canvas.addEventListener("pointerup", release);
        canvas.addEventListener("pointercancel", release);

        pwrButton.addEventListener("click", () => this.pressPwr());
        bootButton.addEventListener("click", () => this.pressBoot());

        window.addEventListener("keydown", (e) => {
            if (e.repeat) return;
            if (e.key === "p" || e.key === "P") this.pressPwr();
            if (e.key === "b" || e.key === "B") this.pressBoot();
            if (e.key === "s" || e.key === "S") this.shake();
            if (e.key === "n" || e.key === "N") this.nudge();
        });
    }

    private clearScenario(): void {
        if (this.scenarioTimer !== null) {
            window.clearTimeout(this.scenarioTimer);
            this.scenarioTimer = null;
        }
        this.accelX = 0;
        this.accelY = 0;
        this.accelZ = 1;
    }

    /** Sustained lateral G-force for 1.4s ("holding on" during a turn, then recovering) */
    simulateCarTurn(direction: -1 | 1 = 1): void {
        this.clearScenario();
        this.accelX = 1.15 * direction;
        this.scenarioTimer = window.setTimeout(() => this.clearScenario(), 1400);
    }

    /** Sustained forward deceleration followed by an abrupt full stop crash */
    simulateHardBrake(): void {
        this.clearScenario();
        this.accelY = -1.2;
        this.scenarioTimer = window.setTimeout(() => {
            // Abrupt stop creates high jerk -> triggers CRASH
            this.accelY = 0.8;
            this.scenarioTimer = window.setTimeout(() => this.clearScenario(), 120);
        }, 850);
    }

    /** Free-fall (0g pulls orb against the front glass) followed by floor impact crash */
    simulateDropAndCrash(): void {
        this.clearScenario();
        this.accelZ = 0.0; // Weightless free-fall toward glass
        this.scenarioTimer = window.setTimeout(() => {
            this.accelZ = 2.6; // Sudden floor impact spike -> triggers CRASH
            this.scenarioTimer = window.setTimeout(() => this.clearScenario(), 140);
        }, 750);
    }
}
