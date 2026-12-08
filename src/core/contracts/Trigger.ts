export enum Trigger {
    FEED = "FEED",
    PLAY = "PLAY",
    PET = "PET",
    PRAISE = "PRAISE",
    SCOLD = "SCOLD",
    GIFT = "GIFT",
    WIN_GAME = "WIN_GAME",
    LOSE_GAME = "LOSE_GAME",
    REFUSE_PLAY = "REFUSE_PLAY",
    LOUD_NOISE = "LOUD_NOISE",
    SHAKE = "SHAKE",
    CRASH = "CRASH",
    NUDGE = "NUDGE",
    NAP = "NAP",
    CHARGE_START = "CHARGE_START",
    IGNORE_TICK = "IGNORE_TICK",
}

export interface TriggerPayload {
    dirX?: number;
    dirY?: number;
    dirZ?: number; // +1 = front glass crash, -1 = back wall crash
    intensity?: number;
}
