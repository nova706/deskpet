import { CoreActivity, type ActivityId } from "../../contracts/Activity";
import type { ActivityActivation, ActivityContext, MutableStatView } from "../../contracts/ActivityBehavior";
import { Emotion } from "../../contracts/Emotion";
import type { HabitatProp, PropSpotPicker } from "../../contracts/HabitatProp";
import { Trigger, type TriggerPayload } from "../../contracts/Trigger";
import { BaseActivityBehavior } from "./BaseActivityBehavior";

export type PropHitTestFn = (
    screenX: number,
    screenY: number,
    cameraX: number,
    cameraY: number,
    zoom: number,
) => string | null;

export type PropFollowUpFn = (
    prop: HabitatProp | undefined,
    ctx: ActivityContext,
) => { activityId: ActivityId; chance: number } | null;

export class PropInteractBehavior extends BaseActivityBehavior {
    readonly id = CoreActivity.INTERACTING;
    readonly label = "Interacting";
    protected override readonly defaultDurationRangeMs = [10_000, 60_000] as const;

    constructor(
        private readonly spotPicker: PropSpotPicker,
        private readonly hitTestSpot?: PropHitTestFn,
        private readonly followUpResolver?: PropFollowUpFn,
    ) {
        super();
    }

    getWeight(ctx: ActivityContext): number {
        const validMood =
            ctx.emotion === Emotion.CONTENT ||
            ctx.emotion === Emotion.IDLE ||
            ctx.emotion === Emotion.BORED ||
            ctx.emotion === Emotion.JOYFUL ||
            ctx.emotion === Emotion.PEACEFUL;

        if (!validMood || ctx.stats.energy <= 30) return 0;
        return 1.4 + ctx.independence * 2.0;
    }

    onStimulus(
        trigger: Trigger,
        payload: TriggerPayload | null,
        current: string,
        ctx: ActivityContext,
    ): ActivityActivation | null {
        if (trigger !== Trigger.NUDGE || payload?.x === undefined || payload?.y === undefined) {
            return null;
        }
        if (
            current !== CoreActivity.NONE &&
            current !== CoreActivity.INVESTIGATING &&
            current !== CoreActivity.INTERACTING
        ) {
            return null;
        }

        const hitKey = this.hitTestSpot
            ? this.hitTestSpot(payload.x, payload.y, payload.cameraX ?? 0, payload.cameraY ?? 0, payload.zoom ?? 1.5)
            : null;
        if (!hitKey) return null;

        const tappedSpot = this.spotPicker.getByKey(hitKey);
        if (!tappedSpot || tappedSpot.reachable === false) return null;

        const interestChance =
            current === CoreActivity.INTERACTING || current === CoreActivity.INVESTIGATING
                ? Math.max(0.65, 0.98 - ctx.independence * 0.15)
                : Math.max(0.55, 0.95 - ctx.independence * 0.25);

        if (Math.random() > interestChance) return null;

        const { durationMs } = super.createActivation(ctx);
        return this.buildStepActivation(tappedSpot.key, tappedSpot.prop, durationMs, ctx);
    }

    override createActivation(ctx: ActivityContext): ActivityActivation {
        const spot = this.spotPicker.pickRandomProp();
        if (!spot) return super.createActivation(ctx);
        const { durationMs } = super.createActivation(ctx);
        return this.buildStepActivation(spot.key, spot.prop, durationMs, ctx);
    }

    onTick(dtSec: number, rawStats: MutableStatView): void {
        this.applyStatRates(dtSec, rawStats, {
            confidence: 0.35,
            wellbeing: 0.2,
            energy: -0.3,
        });
    }

    private buildStepActivation(
        poiId: string,
        prop: HabitatProp | undefined,
        durationMs: number,
        ctx: ActivityContext,
    ): ActivityActivation {
        const followUp = this.followUpResolver?.(prop, ctx) ?? null;
        return {
            durationMs,
            targetPoiId: poiId,
            interactionSteps: [
                {
                    poiId,
                    durationMs,
                    mode: "CASUAL",
                    followUpActivity: followUp?.activityId,
                    followUpChance: followUp?.chance,
                },
            ],
            singleSpot: true,
        };
    }
}
