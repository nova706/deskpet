import { CoreActivity, type ActivityId } from "../contracts/Activity";
import type { ActivityBehavior, ActivityContext } from "../contracts/ActivityBehavior";
import { Emotion } from "../contracts/Emotion";
import type { EngineSnapshot } from "../contracts/EngineSnapshot";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, StorageHAL, type HardwareHAL } from "../contracts/HardwareHAL";
import type { MiniGame } from "../contracts/MiniGame";
import type { PersonalityTuning, StatKey } from "../contracts/PersonalityTuning";
import type { HabitatController } from "../contracts/PetRenderer";
import { Trigger, type TriggerPayload } from "../contracts/Trigger";
import { ActivityDirector } from "./models/ActivityDirector";
import { EmotionStateMachine } from "./models/EmotionStateMachine";
import { InteractionResistanceModel } from "./models/InteractionResistanceModel";
import { SensorStimulusMapper } from "./models/SensorStimulusMapper";
import { StatSimulator } from "./models/StatSimulator";
import { TouchGestureRecognizer } from "./models/TouchGestureRecognizer";
import { TriggerCatalog } from "./models/TriggerCatalog";
import { PersistenceStore } from "./PersistenceStore";

interface PersistedPetState {
    readonly version: 1;
    readonly savedAtMs: number;
    readonly stats: Record<StatKey, number>;
}

export class PetEngine {
    private readonly stats = new StatSimulator();
    private readonly catalog = new TriggerCatalog();
    private readonly emotions = new EmotionStateMachine();
    private readonly resistance = new InteractionResistanceModel();
    private readonly sensorMapper = new SensorStimulusMapper();
    private readonly gestureRecognizer = new TouchGestureRecognizer();
    private readonly viewport: HabitatController;
    private readonly activityDirector: ActivityDirector;

    private readonly persistenceInterval: number = 60_000;
    private readonly storageKey: string;
    private store?: PersistenceStore;
    private saveDirty: boolean = false;
    private saveTimerMs: number = 0;

    private readonly cooldowns = new Map<Trigger, number>();
    private queuedTrigger: Trigger | null = null;
    private queuedPayload: TriggerPayload | null = null;
    private refusedInteractionQueued = false;

    private lastBattery = 1;
    private lastCharging = false;

    paused = false;

    constructor(
        private tuning: PersonalityTuning,
        private games: MiniGame[] = [],
        activities: ActivityBehavior[] = [],
        habitatController: HabitatController,
        storage?: StorageHAL,
        storageKey = "pet_engine_state_v1",
    ) {
        this.activityDirector = new ActivityDirector(activities);
        this.viewport = habitatController;
        this.storageKey = storageKey;

        if (storage) {
            this.store = new PersistenceStore(storage);
            this.restorePersistedState();
        }

        this.emotions.resolve(this.stats.smooth, this.catalog, this.tuning);
        this.startInitialActivity();
    }

    saveNow(): void {
        if (!this.store) return;
        this.saveDirty = false;
        this.saveTimerMs = 0;
        this.store.save<PersistedPetState>(this.storageKey, {
            version: 1,
            savedAtMs: Date.now(),
            stats: this.stats.raw.toRecord(),
        });
    }

    resetPersistedState(): void {
        this.store?.remove(this.storageKey);
        for (const key of Object.keys(this.stats.raw.toRecord()) as StatKey[]) {
            this.stats.setStat(key, 65);
        }
        this.saveNow();
    }

    private restorePersistedState(): void {
        if (!this.store) return;
        const saved = this.store.load<PersistedPetState | null>(this.storageKey, null);
        if (!saved || saved.version !== 1) return;

        for (const [k, v] of Object.entries(saved.stats)) {
            if (typeof v === "number" && Number.isFinite(v)) {
                this.stats.setStat(k as StatKey, v);
            }
        }

        // Apply gentle, capped offline stat drift based on time away (1 hr away ≈ 5 min drift, capped at 12 hrs)
        if (typeof saved.savedAtMs === "number" && saved.savedAtMs > 0) {
            const awaySec = Math.max(0, Math.min(43_200, (Date.now() - saved.savedAtMs) / 1000));
            const scaledSec = awaySec * 0.08;
            if (scaledSec > 1) {
                this.stats.update(
                    scaledSec,
                    scaledSec * 1000,
                    this.lastBattery,
                    this.lastCharging,
                    CoreActivity.NONE,
                    this.catalog,
                    this.tuning,
                    () => { },
                );
                for (const key of Object.keys(this.stats.raw.toRecord()) as StatKey[]) {
                    this.stats.setStat(key, this.stats.raw[key]);
                }
            }
        }

        this.saveDirty = false;
    }

    private startInitialActivity(): void {
        this.activityDirector.update(Math.random() < 0.65 ? 30_000 : 0, this.stats.raw, this.buildActivityContext(), false);
    }

    getTuning(): PersonalityTuning {
        return this.tuning;
    }

    setTuning(tuning: PersonalityTuning): void {
        this.tuning = tuning;
    }

    patchTuning(patch: Partial<PersonalityTuning>): void {
        this.tuning = {
            ...this.tuning,
            ...patch,
            driftMultiplier: { ...this.tuning.driftMultiplier, ...patch.driftMultiplier },
            triggerMultiplier: { ...this.tuning.triggerMultiplier, ...patch.triggerMultiplier },
            emotionBias: { ...this.tuning.emotionBias, ...patch.emotionBias },
        };
    }

    setStat(key: StatKey, value: number): void {
        this.stats.setStat(key, value);
    }

    forceEmotion(emotion: Emotion | null): void {
        this.emotions.force(emotion);
    }

    forceActivity(activityId: ActivityId | null): void {
        this.activityDirector.forceActivity(activityId);
    }

    getHabitatController(): HabitatController {
        return this.viewport;
    }

    trigger(t: Trigger, cooldownMs = 600, payload: TriggerPayload | null = null): boolean {
        if ((this.cooldowns.get(t) ?? 0) > 0) return false;

        const act = this.activityDirector.getCurrent();
        const independence = this.tuning.independence;

        if (t === Trigger.PLAY || t === Trigger.PET) {
            const kind = t === Trigger.PLAY ? "PLAY" : "PET";
            if (this.resistance.shouldRefuse(kind, act, this.emotions.current, this.stats.smooth.energy, independence)) {
                this.stats.raw.add("social", -1.5);
                this.cooldowns.set(t, Math.max(cooldownMs, 650));
                this.refusedInteractionQueued = true;
                return false;
            }
        }

        const isPoke = t === Trigger.NUDGE && payload?.x !== undefined && payload?.y !== undefined;
        if (isPoke) {
            this.resistance.recordPoke(this.stats.raw);
            if (this.resistance.shouldRefuse("TAP", act, this.emotions.current, this.stats.smooth.energy, independence)) {
                this.stats.raw.add("wellbeing", -1.2);
                this.cooldowns.set(t, Math.max(cooldownMs, 550));
                this.refusedInteractionQueued = true;
                return false;
            }
        } else if (t === Trigger.GLASS_KNOCK) {
            this.resistance.recordGlassKnock();
        }

        this.stats.applyTriggerDelta(t, this.catalog, this.tuning);

        if (t === Trigger.CRASH && payload) {
            this.viewport.applyCrashImpulse(payload);
        }

        const { wokeFromSleep } = this.activityDirector.onStimulus(t, this.buildActivityContext(), payload);
        this.emotions.applyStimulusReaction(
            t,
            this.tuning,
            wokeFromSleep,
            this.lastBattery >= 0.15 || this.lastCharging,
        );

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

        if (
            this.resistance.shouldRefuse(
                "GAME",
                this.activityDirector.getCurrent(),
                this.emotions.current,
                this.stats.smooth.energy,
                this.tuning.independence,
            )
        ) {
            this.stats.raw.add("social", -2);
            this.refusedInteractionQueued = true;
            return false;
        }

        if (this.activityDirector.getCurrent() === CoreActivity.ASK_TO_PLAY) {
            this.stats.raw.add("social", 6);
        }

        this.viewport.resumeAutoFollow();
        target.start();
        return true;
    }

    tick(dtMs: number, hal: HardwareHAL): EngineSnapshot {
        const dtSec = dtMs / 1000;
        this.emotions.beginTick();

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
        this.lastBattery = hal.getBattery();
        this.lastCharging = hal.isCharging();
        const audioBands = hal.getAudioBands?.() ?? [noise, noise * 0.85, noise * 0.7, noise * 0.5];

        if (buttons.bootPressed) this.requestGame();

        const activeGame = this.games.find((g) => g.active) ?? null;
        const { touchJustPressed, stimuli } = this.sensorMapper.poll({
            dtMs,
            touch,
            imu,
            buttons,
            noise,
            isMusic,
            charging: this.lastCharging,
            inGame: activeGame !== null,
            currentActivity: this.activityDirector.getCurrent(),
            currentEmotion: this.emotions.current,
            smoothEnergy: this.stats.smooth.energy,
        });

        for (const s of stimuli) {
            if (this.trigger(s.trigger, s.cooldownMs, s.payload)) {
                firedTrigger = s.trigger;
                triggerPayload = s.payload;
            }
        }

        const touchOnPet = touch.down && activeGame === null && this.viewport.isTouchOnPet(touch.x, touch.y);
        const gesture = this.gestureRecognizer.update(dtMs, touch, activeGame === null, touchOnPet);
        this.viewport.handlePanEvent(this.gestureRecognizer.consumePanEvent(), dtSec);

        const wantsToPlay = this.activityDirector.getCurrent() === CoreActivity.ASK_TO_PLAY && activeGame === null;

        if (activeGame) {
            const gameTrigger = activeGame.tick(dtSec, hal);
            if (gameTrigger && this.trigger(gameTrigger, 250)) firedTrigger = gameTrigger;
        } else if (touchJustPressed && wantsToPlay) {
            this.requestGame();
        } else if (gesture) {
            const res = this.dispatchTouchGesture(gesture, touch.x, touch.y);
            if (res) {
                firedTrigger = res.trigger;
                triggerPayload = res.payload;
            }
        }

        this.updateTimers(dtMs, touch.down);

        if (!this.paused) {
            const { criticalBatteryWake, restlessWake } = this.activityDirector.update(
                dtMs,
                this.stats.raw,
                this.buildActivityContext(),
                activeGame !== null,
            );
            if (criticalBatteryWake) this.emotions.setOverride(Emotion.HURT, 1200);
            else if (restlessWake) this.emotions.setOverride(Emotion.TIRED, 1800);

            this.stats.update(
                dtSec,
                dtMs,
                this.lastBattery,
                this.lastCharging,
                this.activityDirector.getCurrent(),
                this.catalog,
                this.tuning,
                () => this.trigger(Trigger.IGNORE_TICK, 0),
            );
        }

        this.emotions.resolve(this.stats.smooth, this.catalog, this.tuning);
        const habitat = this.viewport.step(
            dtSec,
            imu.accelX,
            imu.accelY,
            imu.accelZ,
            activeGame === null,
        );

        const gaze = touch.down
            ? { x: (touch.x / DISPLAY_WIDTH - 0.5) * 2, y: (touch.y / DISPLAY_HEIGHT - 0.5) * 2 }
            : { x: imu.tiltX * 0.35, y: imu.tiltY * 0.35 };

        if (this.store && !this.paused) {
            this.saveTimerMs += dtMs;
            if (this.saveTimerMs >= this.persistenceInterval || (this.saveDirty && this.saveTimerMs >= 1_500)) {
                this.saveNow();
            }
        }

        return {
            emotion: this.emotions.current,
            previousEmotion: this.emotions.previous,
            transitioned: this.emotions.current !== this.emotions.previous,
            firedTrigger,
            triggerPayload,
            activity: this.activityDirector.getState(),
            previousActivity: this.activityDirector.getPrevious(),
            availableActivities: this.activityDirector.getRegisteredList(),
            wantsToPlay,
            refusedInteraction,
            habitat,
            stats: this.stats.smooth.toRecord(),
            rawStats: this.stats.raw.toRecord(),
            gaze,
            touch: { down: touch.down, justPressed: touchJustPressed, x: touch.x, y: touch.y },
            pinch: this.gestureRecognizer.getPinchState(),
            imu: { tiltX: imu.tiltX, tiltY: imu.tiltY, accelX: imu.accelX, accelY: imu.accelY, accelZ: imu.accelZ },
            battery: this.lastBattery,
            charging: this.lastCharging,
            lowBattery: this.lastBattery < 0.15 && !this.lastCharging,
            activeGame: activeGame ? activeGame.getState() : null,
            audioBands,
            noiseLevel: noise,
            isMusic,
        };
    }

    private dispatchTouchGesture(
        gesture: { trigger: Trigger; payload: TriggerPayload | null },
        touchX: number,
        touchY: number,
    ): { trigger: Trigger; payload: TriggerPayload | null } | null {

        if (gesture.trigger === Trigger.PET) {
            if (this.resistance.advancePetStreak() && this.trigger(Trigger.PRAISE, 2500)) {
                return { trigger: Trigger.PRAISE, payload: null };
            }
            return this.trigger(gesture.trigger, 350, gesture.payload) ? gesture : null;
        }

        const cooldown = gesture.trigger === Trigger.GLASS_KNOCK ? 400 : gesture.trigger === Trigger.NUDGE ? 180 : 500;
        const enriched = this.viewport.enrichTouchPayload(gesture.payload, touchX, touchY);

        if (this.trigger(gesture.trigger, cooldown, enriched)) {
            if (gesture.trigger === Trigger.GLASS_KNOCK) this.viewport.resumeAutoFollow();
            return { trigger: gesture.trigger, payload: enriched ?? gesture.payload };
        }

        return null;
    }

    private buildActivityContext(): ActivityContext {
        return {
            emotion: this.emotions.current,
            stats: this.stats.smooth,
            independence: this.tuning.independence,
            battery: this.lastBattery,
            charging: this.lastCharging,
            sustainedMusicMs: this.sensorMapper.getSustainedMusicMs(),
        };
    }

    private updateTimers(dtMs: number, touchDown: boolean): void {
        for (const [key, remaining] of this.cooldowns) {
            if (remaining - dtMs <= 0) this.cooldowns.delete(key);
            else this.cooldowns.set(key, remaining - dtMs);
        }
        this.emotions.updateTimers(dtMs);
        this.resistance.updateTimers(dtMs, touchDown);
    }
}
