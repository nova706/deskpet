import { s, Stats } from "./stats";
import type { Emotion } from "./emotions";
import type { PetEventKind } from "./events";

export const TRIGGERS = {
    FEED: s(12, 5, 0, 0),
    PLAY: s(8, 15, 4, 4),
    PET: s(6, -3, 10, 0),
    PRAISE: s(6, 0, 4, 12),
    SCOLD: s(-10, 0, -6, -12),
    GIFT: s(10, 10, 0, 0),
    WIN_GAME: s(8, 8, 0, 15),
    LOSE_GAME: s(-6, 5, 0, -10),
    LOUD_NOISE: s(-4, 20, 0, -8),
    SHAKE: s(-3, 10, 0, 0),
    NUDGE: s(-1, 5, 5, 0),
    NAP: s(0, -25, 0, 0),
    IGNORE_TICK: s(-1, 0, -3, 0)
} satisfies Record<string, Partial<Stats>>;
export type Trigger = keyof typeof TRIGGERS;

export type TriggerSource = "user" | "device" | "game" | "system";

interface TriggerRule {
    delta: Partial<Stats>;
    sources: TriggerSource[];
    userTriggerable: boolean;
    allowedIn: Emotion[] | "ANY";
    cooldownMs: number;
}

const userAndDevice = ["user", "device"] as TriggerSource[];
const anyEmotion = "ANY" as const;

export const TRIGGER_RULES: Record<Trigger, TriggerRule> = {
    FEED: { delta: TRIGGERS.FEED, sources: ["user"], userTriggerable: true, allowedIn: anyEmotion, cooldownMs: 1200 },
    PLAY: { delta: TRIGGERS.PLAY, sources: [...userAndDevice, "game"], userTriggerable: true, allowedIn: ["JOYFUL", "INTIMATE", "PEACEFUL", "CONTENT", "BORED", "DISAPPOINTED", "IDLE"], cooldownMs: 2000 },
    PET: { delta: TRIGGERS.PET, sources: userAndDevice, userTriggerable: true, allowedIn: anyEmotion, cooldownMs: 500 },
    PRAISE: { delta: TRIGGERS.PRAISE, sources: ["user"], userTriggerable: true, allowedIn: anyEmotion, cooldownMs: 1000 },
    SCOLD: { delta: TRIGGERS.SCOLD, sources: ["user"], userTriggerable: true, allowedIn: anyEmotion, cooldownMs: 1500 },
    GIFT: { delta: TRIGGERS.GIFT, sources: ["user"], userTriggerable: true, allowedIn: anyEmotion, cooldownMs: 1500 },
    WIN_GAME: { delta: TRIGGERS.WIN_GAME, sources: ["game"], userTriggerable: false, allowedIn: anyEmotion, cooldownMs: 500 },
    LOSE_GAME: { delta: TRIGGERS.LOSE_GAME, sources: ["game"], userTriggerable: false, allowedIn: anyEmotion, cooldownMs: 500 },
    LOUD_NOISE: { delta: TRIGGERS.LOUD_NOISE, sources: ["device"], userTriggerable: false, allowedIn: anyEmotion, cooldownMs: 1200 },
    SHAKE: { delta: TRIGGERS.SHAKE, sources: ["device"], userTriggerable: false, allowedIn: anyEmotion, cooldownMs: 1000 },
    NUDGE: { delta: TRIGGERS.NUDGE, sources: ["device"], userTriggerable: false, allowedIn: anyEmotion, cooldownMs: 700 },
    NAP: { delta: TRIGGERS.NAP, sources: ["user"], userTriggerable: true, allowedIn: ["TIRED", "PEACEFUL", "CONTENT", "IDLE"], cooldownMs: 5000 },
    IGNORE_TICK: { delta: TRIGGERS.IGNORE_TICK, sources: ["system"], userTriggerable: false, allowedIn: anyEmotion, cooldownMs: 0 },
};

const EVENT_TRIGGERS: Partial<Record<PetEventKind, Trigger>> = {
    touch: "PET",
    boot: "PLAY",
    shake: "SHAKE",
    tilt: "NUDGE",
    loudNoise: "LOUD_NOISE",
    gameHit: "WIN_GAME",
    gameMiss: "LOSE_GAME",
};

export function triggerForEvent(event: PetEventKind): Trigger | undefined {
    return EVENT_TRIGGERS[event];
}

export type EmoteTriggerMap = Map<Trigger, string>;
