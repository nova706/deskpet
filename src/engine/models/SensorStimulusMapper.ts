import { CoreActivity, type ActivityId } from "../../contracts/Activity";
import { Emotion } from "../../contracts/Emotion";
import type { ButtonSample, ImuSample, TouchSample } from "../../contracts/HardwareHAL";
import { Trigger, type TriggerPayload } from "../../contracts/Trigger";

export interface SensorStimulus {
    readonly trigger: Trigger;
    readonly cooldownMs: number;
    readonly payload: TriggerPayload | null;
}

export interface SensorPollInput {
    readonly dtMs: number;
    readonly touch: TouchSample;
    readonly imu: ImuSample;
    readonly buttons: ButtonSample;
    readonly noise: number;
    readonly isMusic: boolean;
    readonly charging: boolean;
    readonly inGame: boolean;
    readonly currentActivity: ActivityId;
    readonly currentEmotion: Emotion;
    readonly smoothEnergy: number;
}

export class SensorStimulusMapper {
    private prevTouch = false;
    private prevNudge = false;
    private prevNoiseHigh = false;
    private prevMediumNoise = false;
    private prevCharging = false;

    private prevAccel = { x: 0, y: 0, z: 1 };
    private sustainedGMs = 0;
    private sustainedMusicMs = 0;
    private stillnessMs = 0;

    getSustainedMusicMs(): number {
        return this.sustainedMusicMs;
    }

    poll(input: SensorPollInput): {
        touchJustPressed: boolean;
        stimuli: SensorStimulus[];
    } {
        const { dtMs, touch, imu, noise, isMusic, charging, inGame, currentActivity, currentEmotion, smoothEnergy } = input;
        const stimuli: SensorStimulus[] = [];

        if (isMusic) {
            this.sustainedMusicMs += dtMs;
        } else {
            this.sustainedMusicMs = Math.max(0, this.sustainedMusicMs - dtMs * 1.5);
        }

        const noiseHigh = noise >= 0.85;
        const noiseMedium = noise >= 0.68 && noise < 0.85;

        const touchJustPressed = touch.down && !this.prevTouch;
        const nudgeJustStarted = imu.nudged && !this.prevNudge;
        const noiseJustSpiked = noiseHigh && !this.prevNoiseHigh;
        const mediumNoiseJustSpiked = noiseMedium && !this.prevMediumNoise;
        const chargeJustStarted = charging && !this.prevCharging;

        this.prevTouch = touch.down;
        this.prevNudge = imu.nudged;
        this.prevNoiseHigh = noiseHigh;
        this.prevMediumNoise = noiseMedium;
        this.prevCharging = charging;

        if (chargeJustStarted) {
            stimuli.push({ trigger: Trigger.CHARGE_START, cooldownMs: 1000, payload: null });
        }

        if (input.buttons.pwrPressed) {
            stimuli.push({ trigger: Trigger.NAP, cooldownMs: 1500, payload: null });
        }

        const dAx = imu.accelX - this.prevAccel.x;
        const dAy = imu.accelY - this.prevAccel.y;
        const dAz = imu.accelZ - this.prevAccel.z;
        const jerkMag = Math.hypot(dAx, dAy, dAz);
        this.prevAccel = { x: imu.accelX, y: imu.accelY, z: imu.accelZ };

        const isDeviceStill =
            !touch.down &&
            !imu.shaken &&
            !imu.nudged &&
            jerkMag < 0.04 &&
            Math.hypot(imu.tiltX, imu.tiltY) < 0.15;

        if (isDeviceStill && !inGame && currentActivity === CoreActivity.NONE) {
            this.stillnessMs += dtMs;
            if (this.stillnessMs >= 14_000 && smoothEnergy < 65) {
                this.stillnessMs = 0;
                stimuli.push({ trigger: Trigger.NAP, cooldownMs: 5000, payload: null });
            }
        } else {
            this.stillnessMs = 0;
        }

        const lateralG = Math.hypot(imu.accelX, imu.accelY);
        if (lateralG > 0.45) {
            this.sustainedGMs += dtMs;
        } else {
            if (this.sustainedGMs > 600) {
                stimuli.push({ trigger: Trigger.NUDGE, cooldownMs: 1000, payload: null });
            }
            this.sustainedGMs = 0;
        }

        if (!inGame) {
            if (jerkMag >= 1.45) {
                const inv = 1 / jerkMag;
                stimuli.push({
                    trigger: Trigger.CRASH,
                    cooldownMs: 900,
                    payload: {
                        dirX: -dAx * inv,
                        dirY: -dAy * inv,
                        dirZ: -dAz * inv,
                        intensity: Math.min(1, (jerkMag - 1.2) / 1.5),
                    },
                });
            } else if (imu.shaken) {
                stimuli.push({ trigger: Trigger.SHAKE, cooldownMs: 1000, payload: null });
            } else if (noiseJustSpiked) {
                stimuli.push({ trigger: Trigger.LOUD_NOISE, cooldownMs: 1200, payload: null });
            } else if (
                mediumNoiseJustSpiked &&
                (currentActivity === "TANTRUM" || currentActivity === "ZOOMIES" || currentEmotion === Emotion.MAD)
            ) {
                stimuli.push({ trigger: Trigger.SCOLD, cooldownMs: 1200, payload: null });
            } else if (nudgeJustStarted) {
                stimuli.push({ trigger: Trigger.NUDGE, cooldownMs: 800, payload: null });
            }
        }

        return { touchJustPressed, stimuli };
    }
}
