export type ActivityId = string;

export const CoreActivity = {
    NONE: "NONE",
    SLEEPING: "SLEEPING",
    INVESTIGATING: "INVESTIGATING",
    AT_GLASS: "AT_GLASS",
    ASK_TO_PLAY: "ASK_TO_PLAY",
} as const;

export interface ActivityState {
    readonly type: ActivityId;
    readonly label: string;
    readonly elapsedMs: number;
    readonly interrupted: boolean;
    /** Optional normalized [-1..1] focus point on the front glass or enclosure */
    readonly focusX?: number;
    readonly focusY?: number;
    /** Optional specific POI ID to inspect */
    readonly targetPoiId?: string;
    /** When true, pet inspects just the targeted spot/POI rather than wandering to multiple waypoints */
    readonly singleSpot?: boolean;
}
