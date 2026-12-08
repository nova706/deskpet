import { Emotion } from "../../core/contracts/Emotion";
import type {
    AbruptReaction,
    PersonalityTuning,
    StatKey,
} from "../../core/contracts/PersonalityTuning";
import { Trigger } from "../../core/contracts/Trigger";

export class OrbBotTuning implements PersonalityTuning {

    independence = 0.45;
    lowBatteryDrainMultiplier = 1.25;

    readonly driftMultiplier: Partial<Record<StatKey, number>> = {
        wellbeing: 1.0,
        energy: 1.15,
        social: 1.3,
        confidence: 0.9,
    };

    readonly triggerMultiplier: Partial<Record<Trigger, number>> = {
        [Trigger.PET]: 1.25,
        [Trigger.SCOLD]: 1.4,
        [Trigger.PRAISE]: 1.15,
    };

    readonly emotionBias: Partial<Record<Emotion, number>> = {
        [Emotion.JOYFUL]: 4,
        [Emotion.BORED]: 3,
    };

    readonly tauSeconds = 2.5;
    readonly minDwellMs = 1200;

    readonly abruptReactions: Partial<Record<Trigger, AbruptReaction>> = {
        [Trigger.SHAKE]: { emotion: Emotion.MAD, durationMs: 1400 },
        [Trigger.LOUD_NOISE]: { emotion: Emotion.HURT, durationMs: 1200 },
    };
}
