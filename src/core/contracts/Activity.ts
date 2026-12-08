export enum Activity {
    NONE = "NONE",
    SLEEPING = "SLEEPING",
    INVESTIGATING = "INVESTIGATING",
    JAMMING = "JAMMING",
    TANTRUM = "TANTRUM",
    SULKING = "SULKING",
}

export const ALL_ACTIVITIES: Activity[] = Object.values(Activity);

export interface ActivityState {
    readonly type: Activity;
    readonly elapsedMs: number;
    readonly interrupted: boolean;
}
