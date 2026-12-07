export interface TouchSample {
  down: boolean;
  x: number;
  y: number;
}

export interface ImuSample {
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
  shaken: boolean;
  /** Soft motion that is not a full shake (minor look stimulus). */
  nudged: boolean;
  tiltX: number;
  tiltY: number;
}

export interface ButtonSample {
  pwr: boolean;
  boot: boolean;
  pwrPressed: boolean;
  bootPressed: boolean;
}

/** Port surface: browser emulator now, ESP32 drivers later. */
export interface HardwareHAL {
  getBattery(): number;
  isCharging(): boolean;
  getNoiseLevel(): number;
  pollButtons(): ButtonSample;
  pollTouch(): TouchSample;
  pollImu(): ImuSample;
  now(): number;
}
