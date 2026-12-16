export const DISPLAY_WIDTH = 368;
export const DISPLAY_HEIGHT = 448;

export interface TouchSample {
    down: boolean;
    x: number;
    y: number;
    fingerCount: number;
    pinchDistance: number;
    pinchAngle: number;
}

export interface ImuSample {
    tiltX: number;  // -1..1 steady gravity lean
    tiltY: number;  // -1..1 steady gravity lean
    accelX: number; // Linear lateral G-force (-2..2g, 0 = rest)
    accelY: number; // Linear longitudinal G-force (-2..2g, 0 = rest)
    accelZ: number; // Vertical G-force (1 = resting face-up, 0 = free-fall, >2 = floor impact)
    shaken: boolean;
    nudged: boolean;
}

export interface ButtonSample {
    pwrPressed: boolean;
    bootPressed: boolean;
}

export interface StorageHAL {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem?(key: string): void;
}

export interface HardwareHAL {
    readonly storage?: StorageHAL;
    now(): number;
    getBattery(): number;
    isCharging(): boolean;
    getAudioBands?(): readonly [number, number, number, number];
    getNoiseLevel(): number;
    isMusicDetected(): boolean;
    pollTouch(): TouchSample;
    pollImu(): ImuSample;
    pollButtons(): ButtonSample;
}
