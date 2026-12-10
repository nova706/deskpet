import { CoreActivity, type ActivityId } from "./contracts/Activity";
import type { ActivityBehavior, ActivityContext } from "./contracts/ActivityBehavior";
import { Emotion } from "./contracts/Emotion";
import type { EngineSnapshot } from "./contracts/EngineSnapshot";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type HardwareHAL } from "./contracts/HardwareHAL";
import type { MiniGame } from "./contracts/MiniGame";
import type { PersonalityTuning, StatKey } from "./contracts/PersonalityTuning";
import { Trigger, type TriggerPayload } from "./contracts/Trigger";
import { ActivityDirector } from "./models/ActivityDirector";
import { HABITAT_STAGE, projectEnclosurePoint } from "./habitat/HabitatLayout";
import { STAT_KEYS, StatVector } from "./models/StatVector";
import { GESTURE_TUNING, TouchGestureRecognizer } from "./models/TouchGestureRecognizer";
import { TriggerCatalog } from "./models/TriggerCatalog";
import { HabitatPhysics } from "./habitat/HabitatPhysics";
import { HabitatCamera } from "./habitat/HabitatCamera";

export class PetEngine {
    private readonly rawStats = new StatVector();
    private readonly smoothStats = new StatVector();
    private readonly catalog = new TriggerCatalog();
    private readonly gestureRecognizer = new TouchGestureRecognizer();
    private readonly activityDirector: ActivityDirector;
    private readonly habitat = new HabitatPhysics();
    private readonly camera = new HabitatCamera();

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

    private tapAnnoyance = 0;

    private prevAccel = { x: 0, y: 0, z: 1 };
    private sustainedGMs = 0;
    private sustainedMusicMs = 0;
    private stillnessMs = 0;
    private petStreak = 0;
    private prevMediumNoise = false;

    private refusedInteractionQueued = false;

    private lastBattery = 1;
    private lastCharging = false;

    paused = false;

    constructor(
        private tuning: PersonalityTuning,
        private games: MiniGame[] = [],
        activities: ActivityBehavior[] = [],
    ) {
        this.activityDirector = new ActivityDirector(activities);
    }

    setTuning(tuning: PersonalityTuning): void {
        this.tuning = tuning;
    }

    getIndependence(): number {
        return this.tuning.independence ?? 0.5;
    }

    setIndependence(value: number): void {
        const clamped = Math.max(0, Math.min(1, value));
        this.tuning = { ...this.tuning, independence: clamped };
    }

    setStat(key: StatKey, value: number): void {
        this.rawStats.set(key, value);
        this.smoothStats.set(key, value);
    }

    forceEmotion(emotion: Emotion | null): void {
        this.forcedEmotion = emotion;
        if (emotion) this.currentEmotion = emotion;
    }

    forceActivity(activityId: ActivityId | null): void {
        this.activityDirector.forceActivity(activityId);
    }

    getHabitatController(): {
        setTarget: (target: { x?: number; y?: number; z?: number }, speedMultiplier?: number) => void;
        setFreeFloating: (free: boolean) => void;
    } {
        return {
            setTarget: (target, speed = 1.0) => this.habitat.setTarget(target, speed),
            setFreeFloating: (free) => this.habitat.setFreeFloating(free),
        };
    }

    trigger(t: Trigger, cooldownMs = 600, payload: TriggerPayload | null = null): boolean {
        if ((this.cooldowns.get(t) ?? 0) > 0) return false;

        // Probabilistic refusal for PLAY (swipe/pinch) and PET interactions
        if (t === Trigger.PLAY || t === Trigger.PET) {
            const kind = t === Trigger.PLAY ? "PLAY" : "PET";
            if (this.shouldRefuseInteraction(kind)) {
                this.rawStats.add("social", -1.5);
                this.cooldowns.set(t, Math.max(cooldownMs, 650));
                this.refusedInteractionQueued = true;
                return false;
            }
        }

        // Single-tap pokes (NUDGE with coords) build annoyance & allow refusal;
        // deliberate 3-tap GLASS_KNOCK calls the pet to the glass cleanly.
        const isSingleTapPoke =
            t === Trigger.NUDGE && payload?.x !== undefined && payload?.y !== undefined;

        if (isSingleTapPoke) {
            this.tapAnnoyance += 0.85;

            // Poking repeatedly gradually frustrates the pet
            if (this.tapAnnoyance > 2.2) {
                const frustration = Math.min(3.5, (this.tapAnnoyance - 2.2) * 1.1);
                this.rawStats.add("wellbeing", -frustration);
                this.rawStats.add("social", -frustration * 0.5);
            }

            if (this.shouldRefuseInteraction("TAP")) {
                this.rawStats.add("wellbeing", -1.2);
                this.cooldowns.set(t, Math.max(cooldownMs, 550));
                this.refusedInteractionQueued = true;
                return false;
            }
        } else if (t === Trigger.GLASS_KNOCK) {
            // Reset tap annoyance since the user performed a knock gesture rather than random poking
            this.tapAnnoyance = Math.max(0, this.tapAnnoyance - 1.5);
        }

        const multiplier = this.tuning.triggerMultiplier[t] ?? 1;
        const delta = this.catalog.getDelta(t);

        for (const key of STAT_KEYS) {
            const amount = delta[key];
            if (amount !== undefined) {
                this.rawStats.add(key, amount * multiplier);
            }
        }

        if (t === Trigger.CRASH && payload) {
            const power = 1.8 + (payload.intensity ?? 0.7) * 1.6;
            this.habitat.applyImpulse({
                x: (payload.dirX ?? 0) * power,
                y: (payload.dirY ?? 0) * power,
                z: (payload.dirZ ?? 0) * power,
            });
        }

        const ctx = this.buildActivityContext();
        const { wokeFromSleep } = this.activityDirector.onStimulus(t, ctx, payload);

        const abrupt = this.tuning.abruptReactions[t];
        if (abrupt) {
            this.override = { emotion: abrupt.emotion, remainingMs: abrupt.durationMs };
        } else if (t === Trigger.NAP && (this.lastBattery >= 0.15 || this.lastCharging)) {
            this.override = null;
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

        if (this.shouldRefuseInteraction("GAME")) {
            this.rawStats.add("social", -2);
            this.refusedInteractionQueued = true;
            return false;
        }

        if (this.activityDirector.getCurrent() === CoreActivity.ASK_TO_PLAY) {
            this.rawStats.add("social", 6);
        }

        this.camera.resumeAutoFollow();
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

        const refusedInteraction = this.refusedInteractionQueued;
        this.refusedInteractionQueued = false;

        const touch = hal.pollTouch();
        const imu = hal.pollImu();
        const buttons = hal.pollButtons();
        const noise = hal.getNoiseLevel();
        const isMusic = hal.isMusicDetected();
        const noiseHigh = noise >= 0.85;
        const noiseMedium = noise >= 0.68 && noise < 0.85;
        const battery = hal.getBattery();
        const charging = hal.isCharging();

        const audioBands = hal.getAudioBands?.() ?? [noise, noise * 0.85, noise * 0.7, noise * 0.5];

        if (isMusic) {
            this.sustainedMusicMs += dtMs;
        } else {
            this.sustainedMusicMs = Math.max(0, this.sustainedMusicMs - dtMs * 1.5);
        }

        const touchJustPressed = touch.down && !this.prevTouch;
        const nudgeJustStarted = imu.nudged && !this.prevNudge;
        const noiseJustSpiked = noiseHigh && !this.prevNoiseHigh;
        const mediumNoiseJustSpiked = noiseMedium && !this.prevMediumNoise;
        const chargeJustStarted = charging && !this.prevCharging;

        if (!touch.down) {
            this.petStreak = 0;
        }

        this.prevTouch = touch.down;
        this.prevNudge = imu.nudged;
        this.prevNoiseHigh = noiseHigh;
        this.prevMediumNoise = noiseMedium;
        this.prevCharging = charging;
        this.lastBattery = battery;
        this.lastCharging = charging;

        if (chargeJustStarted && this.trigger(Trigger.CHARGE_START, 1000)) {
            firedTrigger = Trigger.CHARGE_START;
        }

        if (buttons.bootPressed) {
            this.requestGame();
        }

        if (buttons.pwrPressed && this.trigger(Trigger.NAP, 1500)) {
            firedTrigger = Trigger.NAP;
        }

        const activeGame = this.games.find((g) => g.active) ?? null;

        // Check if touch starts on the orb so swipes/pets interact with the bot instead of panning
        let touchOnOrb = false;
        if (touch.down && activeGame === null) {
            const proj = projectEnclosurePoint(
                this.habitat.position,
                DISPLAY_WIDTH,
                DISPLAY_HEIGHT,
                this.camera.getX(),
            );
            const orbRadius =
                Math.min(DISPLAY_WIDTH, DISPLAY_HEIGHT) *
                HABITAT_STAGE.ORB_BASE_RADIUS_RATIO *
                proj.depthScale;
            const hitRadius = Math.max(46, orbRadius * GESTURE_TUNING.ORB_TOUCH_HIT_SCALE);
            touchOnOrb = Math.hypot(touch.x - proj.x, touch.y - proj.y) <= hitRadius;
        }

        const gesture = this.gestureRecognizer.update(
            dtMs,
            touch,
            activeGame === null,
            touchOnOrb,
        );
        const panEvent = this.gestureRecognizer.consumePanEvent();

        if (panEvent && activeGame === null) {
            if (panEvent.phase === "START") {
                this.camera.beginManualPan(panEvent.x);
            } else if (panEvent.phase === "MOVE") {
                this.camera.updateManualPan(panEvent.x, dtSec);
            } else if (panEvent.phase === "END") {
                this.camera.endManualPan();
            }
        }

        this.habitat.processAccelerometer(imu.accelX, imu.accelY, imu.accelZ);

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

        if (isDeviceStill && !activeGame && this.activityDirector.getCurrent() === CoreActivity.NONE) {
            this.stillnessMs += dtMs;
            if (this.stillnessMs >= 14_000 && this.smoothStats.energy < 65) {
                this.stillnessMs = 0;
                if (this.trigger(Trigger.NAP, 5000)) {
                    firedTrigger = Trigger.NAP;
                }
            }
        } else {
            this.stillnessMs = 0;
        }

        const lateralG = Math.hypot(imu.accelX, imu.accelY);
        if (lateralG > 0.45) {
            this.sustainedGMs += dtMs;
        } else {
            if (this.sustainedGMs > 600 && this.trigger(Trigger.NUDGE, 1000)) {
                firedTrigger = Trigger.NUDGE;
            }
            this.sustainedGMs = 0;
        }

        const wantsToPlay =
            this.activityDirector.getCurrent() === CoreActivity.ASK_TO_PLAY && activeGame === null;

        if (activeGame) {
            const gameTrigger = activeGame.tick(dtSec, hal);
            if (gameTrigger && this.trigger(gameTrigger, 250)) {
                firedTrigger = gameTrigger;
            }
        } else if (touchJustPressed && wantsToPlay) {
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
            } else if (mediumNoiseJustSpiked && this.isMisbehaving() && this.trigger(Trigger.SCOLD, 1200)) {
                firedTrigger = Trigger.SCOLD;
            } else if (gesture) {
                if (gesture.trigger === Trigger.PET) {
                    this.petStreak++;
                    if (this.petStreak >= 4 && this.trigger(Trigger.PRAISE, 2500)) {
                        this.petStreak = 0;
                        firedTrigger = Trigger.PRAISE;
                    } else if (this.trigger(gesture.trigger, 350, gesture.payload)) {
                        firedTrigger = gesture.trigger;
                        triggerPayload = gesture.payload;
                    }
                } else {
                    const cooldown =
                        gesture.trigger === Trigger.GLASS_KNOCK
                            ? 400
                            : gesture.trigger === Trigger.NUDGE
                                ? 180
                                : 500;
                    const enrichedPayload: TriggerPayload | null = gesture.payload
                        ? { ...gesture.payload, cameraX: this.camera.getX() }
                        : null;
                    if (this.trigger(gesture.trigger, cooldown, enrichedPayload)) {
                        firedTrigger = gesture.trigger;
                        triggerPayload = enrichedPayload;
                        if (gesture.trigger === Trigger.GLASS_KNOCK) {
                            this.camera.resumeAutoFollow();
                        }
                    }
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
            : { x: imu.tiltX * 0.35, y: imu.tiltY * 0.35 };

        this.updateTimers(dtMs);

        if (!this.paused) {
            this.updateStats(dtSec, dtMs, battery, charging, activeGame !== null);
        }

        this.resolveEmotion();
        const habitatBase = this.habitat.update(dtSec);
        if (!activeGame) {
            this.camera.update(dtSec, habitatBase.x, habitatBase.vx);
        }
        const habitatSnapshot = {
            ...habitatBase,
            cameraX: this.camera.getX(),
        };

        return {
            emotion: this.currentEmotion,
            previousEmotion: this.previousEmotion,
            transitioned: this.currentEmotion !== this.previousEmotion,
            firedTrigger,
            triggerPayload,
            activity: this.activityDirector.getState(),
            previousActivity: this.activityDirector.getPrevious(),
            availableActivities: this.activityDirector.getRegisteredList(),
            wantsToPlay:
                this.activityDirector.getCurrent() === CoreActivity.ASK_TO_PLAY && activeGame === null,
            refusedInteraction,
            habitat: habitatSnapshot,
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
            audioBands,
            noiseLevel: noise,
            isMusic
        };
    }

    private isMisbehaving(): boolean {
        const act = this.activityDirector.getCurrent();
        return (
            act === "TANTRUM" ||
            act === "ZOOMIES" ||
            this.currentEmotion === Emotion.MAD
        );
    }

    private shouldRefuseInteraction(kind: "GAME" | "PLAY" | "PET" | "TAP"): boolean {
        const act = this.activityDirector.getCurrent();
        const emotion = this.currentEmotion;
        const independence = this.getIndependence();

        if (kind === "GAME" && act === CoreActivity.ASK_TO_PLAY) {
            return false;
        }

        if (act === CoreActivity.SLEEPING && (kind === "GAME" || kind === "PLAY")) {
            return true;
        }

        let refuseChance = 0;

        // 1. Activity-based resistance
        if (act === "TANTRUM") {
            refuseChance = kind === "PET" ? 0.55 : 0.92;
        } else if (act === "SULKING") {
            refuseChance = kind === "PET" ? 0.35 : 0.72;
        } else if (act === CoreActivity.SLEEPING && kind === "PET") {
            refuseChance = 0.2;
        } else if (act === CoreActivity.SLEEPING && kind === "TAP") {
            refuseChance = 0.45;
        }

        // 2. Emotion-based resistance
        switch (emotion) {
            case Emotion.MAD:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.65 : 0.88);
                break;
            case Emotion.DESPAIR:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.5 : 0.85);
                break;
            case Emotion.HURT:
            case Emotion.DEPRESSED:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.3 : 0.65);
                break;
            case Emotion.TIRED:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.15 : 0.65);
                break;
            case Emotion.DISAPPOINTED:
            case Emotion.BORED:
                refuseChance = Math.max(refuseChance, kind === "PET" ? 0.1 : 0.28);
                break;
        }

        // 3. Repeated tap spam increases refusal odds rapidly
        if (kind === "TAP" && this.tapAnnoyance > 1.8) {
            const spamOdds = Math.min(0.92, (this.tapAnnoyance - 1.8) * 0.28);
            refuseChance = Math.max(refuseChance, spamOdds);
        }

        // 4. Low energy penalty for active play
        if (this.smoothStats.energy < 24 && (kind === "GAME" || kind === "PLAY")) {
            const fatigue = (24 - this.smoothStats.energy) / 24;
            refuseChance = Math.max(refuseChance, 0.45 + fatigue * 0.45);
        }

        if (refuseChance <= 0) {
            return false;
        }

        const independenceShift = (independence - 0.5) * 0.3;
        const finalOdds = Math.max(0.05, Math.min(0.96, refuseChance + independenceShift));

        return Math.random() < finalOdds;
    }

    private buildActivityContext(): ActivityContext {
        return {
            emotion: this.currentEmotion,
            stats: this.smoothStats,
            independence: this.getIndependence(),
            battery: this.lastBattery,
            charging: this.lastCharging,
            sustainedMusicMs: this.sustainedMusicMs,
        };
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

        // Decay tap annoyance over ~6 seconds when left alone
        this.tapAnnoyance = Math.max(0, this.tapAnnoyance - (dtMs / 1000) * 0.45);
    }

    private updateStats(
        dtSec: number,
        dtMs: number,
        battery: number,
        charging: boolean,
        inGame: boolean,
    ): void {
        const ctx = this.buildActivityContext();
        const { criticalBatteryWake, restlessWake } = this.activityDirector.update(
            dtMs,
            this.rawStats,
            ctx,
            inGame,
        );

        if (criticalBatteryWake) {
            this.override = { emotion: Emotion.HURT, remainingMs: 1200 };
        } else if (restlessWake) {
            this.override = { emotion: Emotion.TIRED, remainingMs: 1800 };
        }

        if (this.activityDirector.getCurrent() !== CoreActivity.SLEEPING) {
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
