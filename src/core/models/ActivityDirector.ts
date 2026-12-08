import { Activity, type ActivityState } from "../contracts/Activity";
import { Emotion } from "../contracts/Emotion";
import { Trigger } from "../contracts/Trigger";
import type { StatVector } from "./StatVector";

export class ActivityDirector {
    private current: Activity = Activity.NONE;
    private previous: Activity = Activity.NONE;
    private forced: Activity | null = null;

    private elapsedMs = 0;
    private remainingMs = 0;
    private cooldownMs = 7000;
    private restlessTimerMs = 6000;
    private wasInterrupted = false;

    getCurrent(): Activity {
        return this.current;
    }

    getPrevious(): Activity {
        return this.previous;
    }

    getState(): ActivityState {
        return {
            type: this.current,
            elapsedMs: this.elapsedMs,
            interrupted: this.wasInterrupted,
        };
    }

    forceActivity(activity: Activity | null): void {
        if (!activity || activity === Activity.NONE) {
            this.forced = null;
            this.stopActivity(true);
            return;
        }

        this.forced = activity;
        this.startActivity(activity, 15_000);
    }

    onStimulus(
        trigger: Trigger,
        batteryOk: boolean,
    ): { wokeFromSleep: boolean; abruptWake: boolean } {
        let wokeFromSleep = false;
        let abruptWake = false;

        if (trigger === Trigger.NAP) {
            if (batteryOk) {
                this.startActivity(Activity.SLEEPING, 60_000);
            }
            return { wokeFromSleep, abruptWake };
        }

        if (trigger === Trigger.IGNORE_TICK || this.current === Activity.NONE) {
            return { wokeFromSleep, abruptWake };
        }

        // If manually forced in DevLab, don't auto-interrupt on gentle stimuli
        if (this.forced) return { wokeFromSleep, abruptWake };

        const isHighImpact =
            trigger === Trigger.SHAKE ||
            trigger === Trigger.CRASH ||
            trigger === Trigger.LOUD_NOISE;

        switch (this.current) {
            case Activity.SLEEPING:
                wokeFromSleep = true;
                abruptWake = isHighImpact;
                this.stopActivity(true);
                break;

            case Activity.INVESTIGATING:
            case Activity.JAMMING:
                if (
                    trigger === Trigger.PET ||
                    trigger === Trigger.NUDGE ||
                    trigger === Trigger.FEED ||
                    trigger === Trigger.GIFT ||
                    isHighImpact
                ) {
                    this.stopActivity(true);
                }
                break;

            case Activity.SULKING:
                // Ignores quick taps (NUDGE); requires comforting or high-impact stimuli
                if (
                    trigger === Trigger.PET ||
                    trigger === Trigger.PRAISE ||
                    trigger === Trigger.GIFT ||
                    trigger === Trigger.FEED ||
                    isHighImpact
                ) {
                    this.stopActivity(true);
                }
                break;

            case Activity.TANTRUM:
                // Calmed by petting, scolding, or shaking
                if (
                    trigger === Trigger.PET ||
                    trigger === Trigger.SCOLD ||
                    isHighImpact
                ) {
                    this.stopActivity(true);
                }
                break;
        }

        return { wokeFromSleep, abruptWake };
    }

    update(
        dtMs: number,
        smoothStats: StatVector,
        rawStats: StatVector,
        emotion: Emotion,
        battery: number,
        charging: boolean,
        sustainedMusicMs: number,
        inGame: boolean,
    ): { criticalBatteryWake: boolean; restlessWake: boolean } {
        this.previous = this.current;
        this.wasInterrupted = false;
        let criticalBatteryWake = false;
        let restlessWake = false;

        const dtSec = dtMs / 1000;
        const canSleep = battery >= 0.15 || charging;

        if (inGame) {
            if (this.current !== Activity.NONE) {
                this.stopActivity(false);
            }
            return { criticalBatteryWake, restlessWake };
        }

        if (this.forced) {
            this.current = this.forced;
            this.elapsedMs += dtMs;
            return { criticalBatteryWake, restlessWake };
        }

        // 1. Active Activity Tick
        if (this.current !== Activity.NONE) {
            this.elapsedMs += dtMs;
            this.remainingMs -= dtMs;

            if (this.current === Activity.SLEEPING) {
                if (!canSleep) {
                    this.stopActivity(true);
                    criticalBatteryWake = true;
                    return { criticalBatteryWake, restlessWake };
                }

                const regenRate = charging ? 6.5 : 3.5;
                rawStats.add("energy", regenRate * dtSec);
                rawStats.add("wellbeing", 0.4 * dtSec);

                if (rawStats.energy >= 85) {
                    this.stopActivity(false);
                    return { criticalBatteryWake, restlessWake };
                }

                if (battery < 0.25 && !charging) {
                    this.restlessTimerMs -= dtMs;
                    if (this.restlessTimerMs <= 0) {
                        this.stopActivity(true);
                        restlessWake = true;
                        this.restlessTimerMs = 5000 + Math.random() * 4000;
                        return { criticalBatteryWake, restlessWake };
                    }
                }
            } else {
                this.applyNonSleepStats(dtSec, rawStats);
                if (this.remainingMs <= 0) {
                    this.stopActivity(false);
                }
            }

            return { criticalBatteryWake, restlessWake };
        }

        // 2. Evaluate Starting a New Activity
        if (canSleep && smoothStats.energy < 16) {
            this.startActivity(Activity.SLEEPING, 60_000);
            return { criticalBatteryWake, restlessWake };
        }

        this.cooldownMs = Math.max(0, this.cooldownMs - dtMs);
        if (this.cooldownMs > 0) {
            return { criticalBatteryWake, restlessWake };
        }

        if (sustainedMusicMs >= 2000 && smoothStats.energy > 28) {
            this.startActivity(Activity.JAMMING, 10_000 + Math.random() * 6000);
        } else if (emotion === Emotion.MAD && smoothStats.energy > 62) {
            this.startActivity(Activity.TANTRUM, 5000 + Math.random() * 3000);
        } else if (
            emotion === Emotion.HURT ||
            emotion === Emotion.DEPRESSED ||
            emotion === Emotion.DESPAIR
        ) {
            this.startActivity(Activity.SULKING, 12_000 + Math.random() * 6000);
        } else if (
            (emotion === Emotion.CONTENT ||
                emotion === Emotion.IDLE ||
                emotion === Emotion.BORED) &&
            smoothStats.energy > 45 &&
            Math.random() < 0.015
        ) {
            this.startActivity(Activity.INVESTIGATING, 9000 + Math.random() * 5000);
        }

        return { criticalBatteryWake, restlessWake };
    }

    private startActivity(activity: Activity, durationMs: number): void {
        this.current = activity;
        this.elapsedMs = 0;
        this.remainingMs = durationMs;
    }

    private stopActivity(interrupted: boolean): void {
        this.current = Activity.NONE;
        this.elapsedMs = 0;
        this.remainingMs = 0;
        this.wasInterrupted = interrupted;
        this.cooldownMs = interrupted ? 12_000 : 16_000;
    }

    private applyNonSleepStats(dtSec: number, rawStats: StatVector): void {
        switch (this.current) {
            case Activity.JAMMING:
                rawStats.add("wellbeing", 0.5 * dtSec);
                rawStats.add("social", 0.4 * dtSec);
                rawStats.add("energy", -0.3 * dtSec);
                break;
            case Activity.TANTRUM:
                rawStats.add("energy", -1.8 * dtSec);
                rawStats.add("wellbeing", -0.35 * dtSec);
                break;
            case Activity.INVESTIGATING:
                rawStats.add("confidence", 0.3 * dtSec);
                rawStats.add("energy", -0.35 * dtSec);
                break;
            case Activity.SULKING:
                rawStats.add("social", -0.2 * dtSec);
                break;
        }
    }
}
