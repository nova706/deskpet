import type { Emotion } from "./Emotion";
import { Trigger } from "./Trigger";

export type StatKey = "wellbeing" | "energy" | "social" | "confidence";

export interface AbruptReaction {
    emotion: Emotion;
    durationMs: number;
}

export interface PersonalityTuning {
    readonly driftMultiplier: Partial<Record<StatKey, number>>;
    readonly triggerMultiplier: Partial<Record<Trigger, number>>;
    readonly emotionBias: Partial<Record<Emotion, number>>;
    readonly tauSeconds: number;
    readonly abruptReactions: Partial<Record<Trigger, AbruptReaction>>;
    readonly lowBatteryDrainMultiplier?: number;
    /** 0.0 (clingy/social, near glass) to 1.0 (aloof/independent, longer idle gaps) */
    readonly independence?: number;
}
