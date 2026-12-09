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
    dirX?: number;
    dirY?: number;
    dirZ?: number; // +1 = front glass crash, -1 = back wall crash
    x?: number;    // Normalized [-1..1] screen X
    y?: number;    // Normalized [-1..1] screen Y
    intensity?: number;
}
