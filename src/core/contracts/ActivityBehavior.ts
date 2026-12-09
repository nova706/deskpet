import type { Emotion } from "./Emotion";
import type { Trigger, TriggerPayload } from "./Trigger";
import type { ActivityId, InteractionStep } from "./Activity";
import type { StatVector } from "../models/StatVector";

export interface ActivityContext {
    readonly emotion: Emotion;
    readonly stats: StatVector;
    readonly independence: number;
    readonly battery: number;
    readonly charging: boolean;
    readonly sustainedMusicMs: number;
}

export interface ActivityActivation {
    readonly durationMs: number;
    readonly focusX?: number;
    readonly focusY?: number;
    readonly targetPoiId?: string;
    readonly singleSpot?: boolean;
    readonly interactionSteps?: readonly InteractionStep[];
}

export interface ActivityBehavior {
    readonly id: ActivityId;
    readonly label: string;

    /**
     * Spontaneous selection weight during idle checks (0 = ineligible).
     */
    getWeight(ctx: ActivityContext): number;

    /**
     * Optional immediate activation check that bypasses the idle cooldown
     * (e.g. falling asleep at low energy, dancing when music plays, or throwing a tantrum when mad).
     */
    shouldTriggerImmediately?(ctx: ActivityContext): ActivityActivation | null;

    /**
     * Optional reaction when a stimulus arrives while idle or during another activity
     * (e.g. GLASS_KNOCK -> AT_GLASS, or single tap -> INVESTIGATING).
     */
    onStimulus?(
        trigger: Trigger,
        payload: TriggerPayload | null,
        currentActivity: ActivityId,
        ctx: ActivityContext,
    ): ActivityActivation | null;

    /** Roll randomized duration and optional focus coordinates when started spontaneously */
    createActivation(ctx: ActivityContext): ActivityActivation;

    /** Apply per-second stat changes while active */
    onTick?(dtSec: number, rawStats: StatVector, ctx: ActivityContext): void;

    /** Return true if the incoming trigger should cancel this active behavior */
    shouldInterrupt(trigger: Trigger, independence: number): boolean;
}
