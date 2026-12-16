export type ActivityId = string;

export const CoreActivity = {
    NONE: "NONE",
    SLEEPING: "SLEEPING",
    INVESTIGATING: "INVESTIGATING",
    INTERACTING: "INTERACTING",
    AT_GLASS: "AT_GLASS",
    ASK_TO_PLAY: "ASK_TO_PLAY",
} as const;

export interface InteractionStep {
    readonly poiId: string;
    readonly durationMs: number;
    /** Optional tag for scripted events (e.g. "CASUAL", "URGENT", "VERIFY") */
    readonly mode?: string;
    /** Optional activity to transition into after this step completes (e.g. ASK_TO_PLAY after Arcade) */
    readonly followUpActivity?: ActivityId;
    /** Probability [0..1] of triggering followUpActivity (defaults to 1.0 if omitted) */
    readonly followUpChance?: number;
}

export interface ActivityState {
    readonly type: ActivityId;
    readonly label: string;
    readonly elapsedMs: number;
    readonly interrupted: boolean;
    /** Optional normalized [-1..1] focus point on the front glass or enclosure */
    readonly focusX?: number;
    readonly focusY?: number;
    /** Optional specific POI ID to inspect or interact with */
    readonly targetPoiId?: string;
    /** Ordered sequence of prop interactions (1-step for normal tap, multi-step for scripted events) */
    readonly interactionSteps?: readonly InteractionStep[];
    /** When true, pet inspects just the targeted spot/POI rather than wandering to multiple waypoints */
    readonly singleSpot?: boolean;
}
