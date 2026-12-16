export enum Trigger {
    PLAY = "PLAY",
    PET = "PET",
    PRAISE = "PRAISE",
    SCOLD = "SCOLD",
    WIN_GAME = "WIN_GAME",
    LOSE_GAME = "LOSE_GAME",
    LOUD_NOISE = "LOUD_NOISE",
    SHAKE = "SHAKE",
    CRASH = "CRASH",
    NUDGE = "NUDGE",
    GLASS_KNOCK = "GLASS_KNOCK",
    NAP = "NAP",
    CHARGE_START = "CHARGE_START",
    IGNORE_TICK = "IGNORE_TICK",
}

export interface TriggerPayload {
    readonly cameraX?: number;
    readonly cameraY?: number;
    readonly zoom?: number;
    dirX?: number;
    dirY?: number;
    dirZ?: number;
    x?: number;    // Screen pixel X (or normalized [-1..1] for legacy spots)
    y?: number;    // Screen pixel Y
    intensity?: number;
}
