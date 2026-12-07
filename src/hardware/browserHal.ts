import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../display";
import type {
  ButtonSample,
  HardwareHAL,
  ImuSample,
  TouchSample,
} from "./hal";

export interface BrowserHalState {
  battery: number;
  charging: boolean;
  noiseLevel: number;
  timeScale: number;
  simHour: number | null;
}

export class BrowserHal implements HardwareHAL {
  readonly state: BrowserHalState = {
    battery: 0.82,
    charging: false,
    noiseLevel: 0,
    timeScale: 1,
    simHour: null,
  };

  private origin = performance.now();
  private pwr = false;
  private boot = false;
  private prevPwr = false;
  private prevBoot = false;
  private touch: TouchSample = { down: false, x: 0, y: 0 };
  private shakeUntil = 0;
  private nudgeUntil = 0;
  private tiltX = 0;
  private tiltY = 0;

  getBattery(): number {
    return this.state.battery;
  }

  isCharging(): boolean {
    return this.state.charging;
  }

  getNoiseLevel(): number {
    return this.state.noiseLevel;
  }

  now(): number {
    const real = performance.now() - this.origin;
    return real * this.state.timeScale;
  }

  wallHour(): number {
    if (this.state.simHour != null) return this.state.simHour;
    return new Date().getHours() + new Date().getMinutes() / 60;
  }

  pollButtons(): ButtonSample {
    const pwrPressed = this.pwr && !this.prevPwr;
    const bootPressed = this.boot && !this.prevBoot;
    this.prevPwr = this.pwr;
    this.prevBoot = this.boot;
    return {
      pwr: this.pwr,
      boot: this.boot,
      pwrPressed,
      bootPressed,
    };
  }

  pollTouch(): TouchSample {
    return { ...this.touch };
  }

  pollImu(): ImuSample {
    const t = this.now();
    const shaken = t < this.shakeUntil;
    const nudged = t < this.nudgeUntil;
    return {
      ax: this.tiltX + (shaken ? (Math.random() - 0.5) * 2 : 0),
      ay: this.tiltY + (shaken ? (Math.random() - 0.5) * 2 : 0),
      az: shaken ? 0.2 : 1,
      gx: shaken ? (Math.random() - 0.5) * 8 : 0,
      gy: shaken ? (Math.random() - 0.5) * 8 : 0,
      gz: 0,
      shaken,
      nudged,
      tiltX: this.tiltX,
      tiltY: this.tiltY,
    };
  }

  setPwr(down: boolean): void {
    this.pwr = down;
  }

  setBoot(down: boolean): void {
    this.boot = down;
  }

  setTouch(down: boolean, x: number, y: number): void {
    this.touch = {
      down,
      x: Math.max(0, Math.min(DISPLAY_WIDTH, x)),
      y: Math.max(0, Math.min(DISPLAY_HEIGHT, y)),
    };
  }

  shake(durationMs = 400): void {
    this.shakeUntil = this.now() + durationMs * this.state.timeScale;
  }

  nudge(durationMs = 250): void {
    this.nudgeUntil = this.now() + durationMs * this.state.timeScale;
  }

  setTilt(x: number, y: number): void {
    this.tiltX = x;
    this.tiltY = y;
  }
}
