export interface AudioAnalysis {
    /** Overall normalized volume 0..1 (for clap/scold/loud noise triggers) */
    readonly noiseLevel: number;
    /** True when steady rhythm + continuous audio continuity indicates music */
    readonly isMusic: boolean;
    /** Normalized 4-band FFT levels [bass, lowMid, mid, high] in 0..1 for live equalizer bars */
    readonly bands: readonly [number, number, number, number];
}

export class MicAudioAnalyzer {
    private stream: MediaStream | null = null;
    private audioCtx: AudioContext | null = null;
    private source: MediaStreamAudioSourceNode | null = null;
    private analyser: AnalyserNode | null = null;

    private timeData: Uint8Array<ArrayBuffer> | null = null;
    private freqData: Uint8Array<ArrayBuffer> | null = null;

    // Adaptive ambient noise floor & slow peak tracker for quiet laptop/phone mics
    private rollingLowMidAvg = 0;
    private beatPulseScore = 0;
    private spectralFluxAvg = 0;
    private prevSpectrum: Float32Array | null = null;
    private activeFrameRatio = 0;
    private lastSampleTime = 0;

    get isActive(): boolean {
        return this.analyser !== null;
    }

    async start(): Promise<boolean> {
        if (this.analyser) return true;
        if (!navigator.mediaDevices?.getUserMedia) return false;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                },
                video: false,
            });

            this.stream = stream;
            this.audioCtx = new AudioContext();
            this.source = this.audioCtx.createMediaStreamSource(stream);
            this.analyser = this.audioCtx.createAnalyser();
            this.analyser.fftSize = 1024;
            this.analyser.smoothingTimeConstant = 0.6;
            // Widen dB range so quiet room audio registers clearly in byte frequency data
            this.analyser.minDecibels = -95;
            this.analyser.maxDecibels = -25;

            this.timeData = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));
            this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
            this.source.connect(this.analyser);
            this.lastSampleTime = performance.now();
            return true;
        } catch {
            this.stop();
            return false;
        }
    }

    stop(): void {
        this.source?.disconnect();
        this.stream?.getTracks().forEach((track) => track.stop());
        void this.audioCtx?.close().catch(() => {});

        this.stream = null;
        this.audioCtx = null;
        this.source = null;
        this.analyser = null;
        this.timeData = null;
        this.freqData = null;
        this.rollingLowMidAvg = 0;
        this.beatPulseScore = 0;
        this.activeFrameRatio = 0;
    }

    analyze(): AudioAnalysis {
        if (!this.analyser || !this.timeData || !this.freqData || !this.audioCtx) {
            return { noiseLevel: 0, isMusic: false, bands: [0, 0, 0, 0] };
        }

        const now = performance.now();
        const dtSec = Math.min(0.1, Math.max(0.001, (now - this.lastSampleTime) / 1000));
        this.lastSampleTime = now;

        // 1. Overall RMS volume
        this.analyser.getByteTimeDomainData(this.timeData);
        let sumSq = 0;
        for (let i = 0; i < this.timeData.length; i++) {
            const norm = (this.timeData[i] - 128) / 128;
            sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / this.timeData.length);

        // Sensitive internal level for quiet room music detection
        const gatedRms = Math.max(0, rms - 0.0045);
        const musicSignalLevel = Math.min(1, Math.pow(gatedRms * 16, 0.68));

        // Tamer public noiseLevel so coughs/speech stay around 30-55% and only sharp claps/shouts hit >80%
        const noiseLevel = Math.min(1, Math.pow(gatedRms * 5.2, 0.85));

        // 2. Frequency-band energy & frame-to-frame spectral flux
        this.analyser.getByteFrequencyData(this.freqData);
        const binHz = this.audioCtx.sampleRate / this.analyser.fftSize;

        if (!this.prevSpectrum || this.prevSpectrum.length !== this.freqData.length) {
            this.prevSpectrum = new Float32Array(this.freqData.length);
        }

        // Measure how much the spectrum is changing frame-to-frame (fans are static; music moves)
        let fluxSum = 0;
        const maxMusicBin = Math.min(this.freqData.length - 1, Math.ceil(6000 / binHz));
        for (let i = 2; i <= maxMusicBin; i++) {
            const mag = this.freqData[i] / 255;
            const diff = Math.abs(mag - this.prevSpectrum[i]);
            fluxSum += diff;
            this.prevSpectrum[i] = mag;
        }
        const instantFlux = fluxSum / Math.max(1, maxMusicBin - 1);
        const fluxAlpha = 1 - Math.exp(-dtSec * 2.2);
        this.spectralFluxAvg += (instantFlux - this.spectralFluxAvg) * fluxAlpha;

        const lowMidEnergy = this.averageBandEnergy(80, 360, binHz);
        const vocalEnergy = this.averageBandEnergy(450, 2400, binHz);
        const highEnergy = this.averageBandEnergy(3000, 9000, binHz);

        // 3. Continuity: music stays continuously active; talking has gaps between words
        const hasSignal = musicSignalLevel > 0.16 && musicSignalLevel < 0.92;
        const continuityAlpha = 1 - Math.exp(-dtSec * 1.4);
        this.activeFrameRatio += ((hasSignal ? 1 : 0) - this.activeFrameRatio) * continuityAlpha;

        // 4. Rhythmic beat pulses in the low-mid band
        const lowMidAlpha = 1 - Math.exp(-dtSec * 3.2);
        this.rollingLowMidAvg += (lowMidEnergy - this.rollingLowMidAvg) * lowMidAlpha;

        const transient = Math.max(0, lowMidEnergy - this.rollingLowMidAvg * 1.08);
        const pulseDecay = Math.exp(-dtSec * 0.9);
        this.beatPulseScore = Math.min(1.5, this.beatPulseScore * pulseDecay + transient * 3.5);

        // Reject static fan drones: require noticeable spectral movement (flux) OR beat pulses
        const isDynamicAudio = this.spectralFluxAvg > 0.022 || this.beatPulseScore > 0.22;

        const warmthRatio = lowMidEnergy / Math.max(0.05, vocalEnergy);
        const hasMusicalPattern =
            isDynamicAudio &&
            lowMidEnergy > 0.16 &&
            (warmthRatio > 0.72 || this.beatPulseScore > 0.22 || highEnergy > 0.14);

        const isMusic = hasSignal && this.activeFrameRatio > 0.68 && hasMusicalPattern;

        const subBass = this.averageBandEnergy(40, 140, binHz);
        const bands: readonly [number, number, number, number] = [
            Math.min(1, Math.pow(subBass * 1.35, 0.85)),
            Math.min(1, Math.pow(lowMidEnergy * 1.4, 0.85)),
            Math.min(1, Math.pow(vocalEnergy * 1.5, 0.85)),
            Math.min(1, Math.pow(highEnergy * 1.65, 0.85)),
        ];

        return { noiseLevel, isMusic, bands };
    }


    private averageBandEnergy(minHz: number, maxHz: number, binHz: number): number {
        if (!this.freqData) return 0;
        const startBin = Math.max(1, Math.floor(minHz / binHz));
        const endBin = Math.min(this.freqData.length - 1, Math.ceil(maxHz / binHz));
        if (endBin < startBin) return 0;

        let sum = 0;
        for (let i = startBin; i <= endBin; i++) {
            sum += this.freqData[i] / 255;
        }
        return sum / (endBin - startBin + 1);
    }
}
