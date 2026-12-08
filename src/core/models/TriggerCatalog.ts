import { ALL_EMOTIONS, Emotion } from "../contracts/Emotion";
import type { PersonalityTuning, StatKey } from "../contracts/PersonalityTuning";
import { Trigger } from "../contracts/Trigger";
import { StatVector } from "./StatVector";

export class TriggerCatalog {
    readonly baseDrift: Record<StatKey, number> = {
        wellbeing: -0.015,
        energy: -0.01,
        social: -0.025,
        confidence: -0.005,
    };

    private readonly deltas: Record<Trigger, Partial<Record<StatKey, number>>> = {
        [Trigger.FEED]: { wellbeing: 12, energy: 5 },
        [Trigger.PLAY]: { wellbeing: 8, energy: 15, social: 4, confidence: 4 },
        [Trigger.PET]: { wellbeing: 6, energy: -3, social: 10 },
        [Trigger.PRAISE]: { wellbeing: 6, social: 4, confidence: 12 },
        [Trigger.SCOLD]: { wellbeing: -10, social: -6, confidence: -12 },
        [Trigger.GIFT]: { wellbeing: 10, energy: 10 },
        [Trigger.WIN_GAME]: { wellbeing: 10, energy: 10, social: 6, confidence: 15 },
        [Trigger.LOSE_GAME]: { wellbeing: 6, energy: 6, social: 4, confidence: -5 },
        [Trigger.LOUD_NOISE]: { wellbeing: -4, energy: 20, confidence: -8 },
        [Trigger.SHAKE]: { wellbeing: -3, energy: 10 },
        [Trigger.NUDGE]: { energy: 5, social: 5 },
        [Trigger.NAP]: { energy: -15 },
        [Trigger.IGNORE_TICK]: { wellbeing: -1, social: -3 },
        [Trigger.CHARGE_START]: { wellbeing: 10, energy: 8, confidence: 6 },
        [Trigger.REFUSE_PLAY]: { social: -2 },
        [Trigger.CRASH]: { wellbeing: -8, energy: 15, confidence: -6 }
    };

    private readonly prototypes: Record<Emotion, StatVector> = {
        [Emotion.JOYFUL]: new StatVector(88, 78, 85, 82),
        [Emotion.INTIMATE]: new StatVector(82, 42, 92, 75),
        [Emotion.PEACEFUL]: new StatVector(82, 28, 66, 72),
        [Emotion.CONTENT]: new StatVector(65, 40, 55, 60),
        [Emotion.BORED]: new StatVector(42, 36, 28, 48),
        [Emotion.DISAPPOINTED]: new StatVector(32, 38, 30, 36),
        [Emotion.HURT]: new StatVector(28, 34, 24, 25),
        [Emotion.DEPRESSED]: new StatVector(18, 20, 18, 24),
        [Emotion.DESPAIR]: new StatVector(8, 12, 10, 10),
        [Emotion.MAD]: new StatVector(25, 82, 24, 28),
        [Emotion.IDLE]: new StatVector(65, 52, 52, 55),
        [Emotion.TIRED]: new StatVector(40, 12, 40, 45),
        [Emotion.SLEEPING]: new StatVector(55, 8, 45, 50),
    };

    getDelta(trigger: Trigger): Partial<Record<StatKey, number>> {
        return this.deltas[trigger];
    }

    findNearestEmotion(
        stats: StatVector,
        currentEmotion: Emotion,
        tuning: PersonalityTuning,
        hysteresis = 5,
    ): Emotion {
        const candidates = ALL_EMOTIONS.filter((e) => e !== Emotion.SLEEPING);
        const scoreFor = (e: Emotion) =>
            stats.distanceTo(this.prototypes[e]) - (tuning.emotionBias[e] ?? 0);

        let best = currentEmotion === Emotion.SLEEPING ? Emotion.CONTENT : currentEmotion;
        let bestScore = scoreFor(best);

        for (const emotion of candidates) {
            if (emotion === best) continue;
            const score = scoreFor(emotion);
            if (score + hysteresis < bestScore) {
                bestScore = score;
                best = emotion;
            }
        }
        return best;
    }
}
