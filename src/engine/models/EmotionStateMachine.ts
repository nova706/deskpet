import { Emotion } from "../../contracts/Emotion";
import type { PersonalityTuning } from "../../contracts/PersonalityTuning";
import { Trigger } from "../../contracts/Trigger";
import type { StatVector } from "./StatVector";
import type { TriggerCatalog } from "./TriggerCatalog";

export class EmotionStateMachine {
    current: Emotion = Emotion.CONTENT;
    previous: Emotion = Emotion.CONTENT;

    private forced: Emotion | null = null;
    private override: { emotion: Emotion; remainingMs: number } | null = null;

    beginTick(): void {
        this.previous = this.current;
    }

    force(emotion: Emotion | null): void {
        this.forced = emotion;
        if (emotion) this.current = emotion;
    }

    setOverride(emotion: Emotion, durationMs: number): void {
        this.override = { emotion, remainingMs: durationMs };
    }

    clearOverride(): void {
        this.override = null;
    }

    applyStimulusReaction(
        t: Trigger,
        tuning: PersonalityTuning,
        wokeFromSleep: boolean,
        canSleep: boolean,
    ): void {
        const abrupt = tuning.abruptReactions[t];
        if (abrupt) {
            this.setOverride(abrupt.emotion, abrupt.durationMs);
        } else if (t === Trigger.NAP && canSleep) {
            this.clearOverride();
        } else if (wokeFromSleep) {
            this.setOverride(Emotion.IDLE, 900);
        }
    }

    updateTimers(dtMs: number): void {
        if (!this.override) return;
        this.override.remainingMs -= dtMs;
        if (this.override.remainingMs <= 0) {
            this.override = null;
        }
    }

    resolve(smoothStats: StatVector, catalog: TriggerCatalog, tuning: PersonalityTuning): void {
        if (this.forced) {
            this.current = this.forced;
        } else if (this.override) {
            this.current = this.override.emotion;
        } else {
            this.current = catalog.findNearestEmotion(smoothStats, this.current, tuning);
        }
    }
}
