import { Activity } from "./contracts/Activity";
import { Emotion } from "./contracts/Emotion";
import type { EngineSnapshot } from "./contracts/EngineSnapshot";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type HardwareHAL } from "./contracts/HardwareHAL";
import type { MiniGame } from "./contracts/MiniGame";
import type { PersonalityTuning, StatKey } from "./contracts/PersonalityTuning";
import { Trigger, type TriggerPayload } from "./contracts/Trigger";
import { ActivityDirector } from "./models/ActivityDirector";
import { STAT_KEYS, StatVector } from "./models/StatVector";
import { TouchGestureRecognizer } from "./models/TouchGestureRecognizer";
import { TriggerCatalog } from "./models/TriggerCatalog";

export class PetEngine {
    private readonly rawStats = new StatVector();
    private readonly smoothStats = new StatVector();
    private readonly catalog = new TriggerCatalog();
    private readonly gestureRecognizer = new TouchGestureRecognizer();
    private readonly activityDirector = new ActivityDirector();

    private currentEmotion: Emotion = Emotion.CONTENT;
    private previousEmotion: Emotion = Emotion.CONTENT;
    private forcedEmotion: Emotion | null = null;

    private ignoreTimerMs = 0;
    private override: { emotion: Emotion; remainingMs: number } | null = null;
    private readonly cooldowns = new Map<Trigger, number>();
    private queuedTrigger: Trigger | null = null;
    private queuedPayload: TriggerPayload | null = null;

    private prevTouch = false;
    private prevNudge = false;
    private prevNoiseHigh = false;
    private prevCharging = false;

    private prevAccel = { x: 0, y: 0, z: 1 };
    private sustainedGMs = 0;
    private sustainedMusicMs = 0;

    private lastBattery = 1;
    private lastCharging = false;

    private inviteCooldownMs = 8000;
    private inviteRemainingMs = 0;

    paused = false;

    constructor(
        private tuning: PersonalityTuning,
        private games: MiniGame[] = [],
    ) { }

    setTuning(tuning: PersonalityTuning): void {
        this.tuning = tuning;
    }

    setStat(key: StatKey, value: number): void {
        this.rawStats.set(key, value);
        this.smoothStats.set(key, value);
    }

    forceEmotion(emotion: Emotion | null): void {
        this.forcedEmotion = emotion;
        if (emotion) this.currentEmotion = emotion;
    }

    forceActivity(activity: Activity | null): void {
        this.activityDirector.forceActivity(activity);
    }

    trigger(t: Trigger, cooldownMs = 600, payload: TriggerPayload | null = null): boolean {
        if ((this.cooldowns.get(t) ?? 0) > 0) return false;

        const multiplier = this.tuning.triggerMultiplier[t] ?? 1;
        const delta = this.catalog.getDelta(t);

        for (const key of STAT_KEYS) {
            const amount = delta[key];
            if (amount !== undefined) {
                this.rawStats.add(key, amount * multiplier);
            }
        }

        const canSleep = this.lastBattery >= 0.15 || this.lastCharging;
        const { wokeFromSleep } = this.activityDirector.onStimulus(t, canSleep);

        const abrupt = this.tuning.abruptReactions[t];
        if (abrupt) {
            this.override = { emotion: abrupt.emotion, remainingMs: abrupt.durationMs };
        } else if (t === Trigger.NAP && canSleep) {
            this.override = null;
            this.inviteRemainingMs = 0;
        } else if (wokeFromSleep) {
            this.override = { emotion: Emotion.IDLE, remainingMs: 900 };
        }

        if (cooldownMs > 0) this.cooldowns.set(t, cooldownMs);
        this.queuedTrigger = t;
        this.queuedPayload = payload;
        return true;
    }

    requestGame(id?: string): boolean {
        const active = this.games.find((g) => g.active);
        if (active) {
            active.stop();
            return false;
        }

        const target = id ? this.games.find((g) => g.id === id) : this.games[0];
        if (!target) return false;

        const unwillingEmotions = new Set<Emotion>([
            Emotion.TIRED,
            Emotion.MAD,
            Emotion.HURT,
            Emotion.DEPRESSED,
            Emotion.DESPAIR,
        ]);

        if (
            this.activityDirector.getCurrent() === Activity.SLEEPING ||
            this.activityDirector.getCurrent() === Activity.TANTRUM ||
            this.activityDirector.getCurrent() === Activity.SULKING ||
            unwillingEmotions.has(this.currentEmotion) ||
            this.smoothStats.energy < 24
        ) {
            this.trigger(Trigger.REFUSE_PLAY, 800);
            return false;
        }

        if (this.inviteRemainingMs > 0) {
            this.rawStats.add("social", 6);
            this.inviteRemainingMs = 0;
        }

        this.inviteCooldownMs = 15_000;
        target.start();
        return true;
    }

    tick(dtMs: number, hal: HardwareHAL): EngineSnapshot {
        const dtSec = dtMs / 1000;
        this.previousEmotion = this.currentEmotion;
        let firedTrigger = this.queuedTrigger;
        let triggerPayload = this.queuedPayload;
        this.queuedTrigger = null;
        this.queuedPayload = null;

        const touch = hal.pollTouch();
        const imu = hal.pollImu();
        const buttons = hal.pollButtons();
        const noise = hal.getNoiseLevel();
        const noiseHigh = noise >= 0.75;
        const battery = hal.getBattery();
        const charging = hal.isCharging();

        // Track sustained rhythmic/ambient sound band for JAMMING activity
        if (noise >= 0.2 && noise <= 0.68) {
            this.sustainedMusicMs += dtMs;
        } else {
            this.sustainedMusicMs = Math.max(0, this.sustainedMusicMs - dtMs * 1.5);
        }

        const touchJustPressed = touch.down && !this.prevTouch;
        const nudgeJustStarted = imu.nudged && !this.prevNudge;
        const noiseJustSpiked = noiseHigh && !this.prevNoiseHigh;
        const chargeJustStarted = charging && !this.prevCharging;

        this.prevTouch = touch.down;
        this.prevNudge = imu.nudged;
        this.prevNoiseHigh = noiseHigh;
        this.prevCharging = charging;
        this.lastBattery = battery;
        this.lastCharging = charging;

        if (chargeJustStarted && this.trigger(Trigger.CHARGE_START, 1000)) {
            firedTrigger = Trigger.CHARGE_START;
        }

        if (buttons.bootPressed) {
            this.requestGame();
        }

        const activeGame = this.games.find((g) => g.active) ?? null;
        const gesture = this.gestureRecognizer.update(dtMs, touch);

        const dAx = imu.accelX - this.prevAccel.x;
        const dAy = imu.accelY - this.prevAccel.y;
        const dAz = imu.accelZ - this.prevAccel.z;
        const jerkMag = Math.hypot(dAx, dAy, dAz);
        this.prevAccel = { x: imu.accelX, y: imu.accelY, z: imu.accelZ };

        const lateralG = Math.hypot(imu.accelX, imu.accelY);
        if (lateralG > 0.45) {
            this.sustainedGMs += dtMs;
        } else {
            if (this.sustainedGMs > 600 && this.trigger(Trigger.NUDGE, 1000)) {
                firedTrigger = Trigger.NUDGE;
            }
            this.sustainedGMs = 0;
        }

        if (activeGame) {
            const gameTrigger = activeGame.tick(dtSec, hal);
            if (gameTrigger && this.trigger(gameTrigger, 250)) {
                firedTrigger = gameTrigger;
            }
        } else if (touchJustPressed && this.inviteRemainingMs > 0) {
            this.requestGame();
        } else {
            if (jerkMag >= 1.45) {
                const inv = 1 / jerkMag;
                const payload: TriggerPayload = {
                    dirX: -dAx * inv,
                    dirY: -dAy * inv,
                    dirZ: -dAz * inv,
                    intensity: Math.min(1, (jerkMag - 1.2) / 1.5),
                };
                if (this.trigger(Trigger.CRASH, 900, payload)) {
                    firedTrigger = Trigger.CRASH;
                    triggerPayload = payload;
                }
            } else if (imu.shaken && this.trigger(Trigger.SHAKE, 1000)) {
                firedTrigger = Trigger.SHAKE;
            } else if (noiseJustSpiked && this.trigger(Trigger.LOUD_NOISE, 1200)) {
                firedTrigger = Trigger.LOUD_NOISE;
            } else if (gesture) {
                const cooldown =
                    gesture.trigger === Trigger.PET
                        ? 350
                        : gesture.trigger === Trigger.NUDGE
                            ? 220
                            : 500;
                if (this.trigger(gesture.trigger, cooldown, gesture.payload)) {
                    firedTrigger = gesture.trigger;
                    triggerPayload = gesture.payload;
                }
            } else if (nudgeJustStarted && this.trigger(Trigger.NUDGE, 800)) {
                firedTrigger = Trigger.NUDGE;
            }
        }

        const gaze = touch.down
            ? {
                x: (touch.x / DISPLAY_WIDTH - 0.5) * 2,
                y: (touch.y / DISPLAY_HEIGHT - 0.5) * 2,
            }
            : { x: imu.tiltX, y: imu.tiltY };

        this.updateTimers(dtMs);

        if (!this.paused) {
            this.updateStats(dtSec, dtMs, battery, charging, activeGame !== null);
            this.updatePlayInvitation(dtMs, activeGame !== null);
        }

        this.resolveEmotion();

        return {
            emotion: this.currentEmotion,
            previousEmotion: this.previousEmotion,
            transitioned: this.currentEmotion !== this.previousEmotion,
            firedTrigger,
            triggerPayload,
            activity: this.activityDirector.getState(),
            previousActivity: this.activityDirector.getPrevious(),
            wantsToPlay: this.inviteRemainingMs > 0 && activeGame === null,
            stats: this.smoothStats.toRecord(),
            rawStats: this.rawStats.toRecord(),
            gaze,
            touch: { down: touch.down, justPressed: touchJustPressed, x: touch.x, y: touch.y },
            pinch: this.gestureRecognizer.getPinchState(),
            imu: {
                tiltX: imu.tiltX,
                tiltY: imu.tiltY,
                accelX: imu.accelX,
                accelY: imu.accelY,
                accelZ: imu.accelZ,
            },
            battery,
            charging,
            lowBattery: battery < 0.15 && !charging,
            activeGame: activeGame ? activeGame.getState() : null,
        };
    }

    private updatePlayInvitation(dtMs: number, inGame: boolean): void {
        if (inGame || this.activityDirector.getCurrent() !== Activity.NONE) {
            this.inviteRemainingMs = 0;
            return;
        }

        if (this.inviteRemainingMs > 0) {
            this.inviteRemainingMs = Math.max(0, this.inviteRemainingMs - dtMs);
            return;
        }

        this.inviteCooldownMs -= dtMs;
        const eligibleMood =
            this.currentEmotion === Emotion.BORED ||
            this.currentEmotion === Emotion.IDLE ||
            this.currentEmotion === Emotion.CONTENT;

        if (this.inviteCooldownMs <= 0 && eligibleMood && this.smoothStats.energy > 42) {
            this.inviteRemainingMs = 9500;
            this.inviteCooldownMs = 22_000 + Math.random() * 10_000;
        }
    }

    private updateTimers(dtMs: number): void {
        for (const [key, remaining] of this.cooldowns) {
            if (remaining - dtMs <= 0) this.cooldowns.delete(key);
            else this.cooldowns.set(key, remaining - dtMs);
        }

        if (this.override) {
            this.override.remainingMs -= dtMs;
            if (this.override.remainingMs <= 0) this.override = null;
        }
    }

    private updateStats(
        dtSec: number,
        dtMs: number,
        battery: number,
        charging: boolean,
        inGame: boolean,
    ): void {
        const { criticalBatteryWake, restlessWake } = this.activityDirector.update(
            dtMs,
            this.smoothStats,
            this.rawStats,
            this.currentEmotion,
            battery,
            charging,
            this.sustainedMusicMs,
            inGame,
        );

        if (criticalBatteryWake) {
            this.override = { emotion: Emotion.HURT, remainingMs: 1200 };
        } else if (restlessWake) {
            this.override = { emotion: Emotion.TIRED, remainingMs: 1800 };
        }

        // Apply normal passive decay whenever not sleeping
        if (this.activityDirector.getCurrent() !== Activity.SLEEPING) {
            for (const key of STAT_KEYS) {
                const mult = this.tuning.driftMultiplier[key] ?? 1;
                this.rawStats.add(key, this.catalog.baseDrift[key] * mult * dtSec);
            }

            if (battery < 0.2 && !charging) {
                const severity = (0.2 - battery) / 0.2;
                const drainMult = (this.tuning.lowBatteryDrainMultiplier ?? 1) * (0.5 + severity);
                this.rawStats.add("wellbeing", -0.25 * drainMult * dtSec);
                this.rawStats.add("confidence", -0.12 * drainMult * dtSec);
            }

            const energyTarget = (charging ? Math.max(battery, 0.65) : battery) * 100;
            const energyRate = charging ? 0.06 : 0.025;
            this.rawStats.add(
                "energy",
                (energyTarget - this.rawStats.energy) * Math.min(1, energyRate * dtSec),
            );
            this.ignoreTimerMs += dtMs;

            if (this.ignoreTimerMs >= 15_000) {
                this.ignoreTimerMs = 0;
                this.trigger(Trigger.IGNORE_TICK, 0);
            }
        }

        const alpha = 1 - Math.exp(-dtSec / this.tuning.tauSeconds);

        for (const key of STAT_KEYS) {
            this.smoothStats.add(key, (this.rawStats[key] - this.smoothStats[key]) * alpha);
        }
    }

    private resolveEmotion(): void {
        if (this.forcedEmotion) {
            this.currentEmotion = this.forcedEmotion;
            return;
        }

        if (this.override) {
            this.currentEmotion = this.override.emotion;
            return;
        }

        this.currentEmotion = this.catalog.findNearestEmotion(
            this.smoothStats,
            this.currentEmotion,
            this.tuning,
        );
    }
}
