import { CoreActivity, type ActivityId } from "../contracts/Activity";
import type { ActivityActivation, ActivityBehavior, ActivityContext } from "../contracts/ActivityBehavior";
import { Emotion } from "../contracts/Emotion";
import type { HabitatProp } from "../contracts/HabitatProp";
import { Trigger, type TriggerPayload } from "../contracts/Trigger";
import { HabitatLayout } from "../habitat/HabitatLayout";
import { ISO_STAGE } from "../habitat/IsoProjection";
import type { StatVector } from "../models/StatVector";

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

export class PropInteractBehavior implements ActivityBehavior {
    readonly id = CoreActivity.INTERACTING;
    readonly label = "Interacting";

    constructor(
        private readonly layout: HabitatLayout,
        private readonly hitTestSpot?: PropHitTestFn,
        private readonly followUpResolver?: PropFollowUpFn,
    ) { }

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

        const camX = payload.cameraX ?? 0;
        const camY = payload.cameraY ?? 0;
        const zoom = payload.zoom ?? ISO_STAGE.DEFAULT_ZOOM;
        const hitKey = this.hitTestSpot ? this.hitTestSpot(payload.x, payload.y, camX, camY, zoom) : null;
        if (!hitKey) {
            return null;
        }

        const tappedSpot = this.layout.getByKey(hitKey);
        if (!tappedSpot) {
            return null;
        }

        const interestChance =
            current === CoreActivity.INTERACTING || current === CoreActivity.INVESTIGATING
                ? Math.max(0.65, 0.98 - ctx.independence * 0.15)
                : Math.max(0.55, 0.95 - ctx.independence * 0.25);

        if (Math.random() > interestChance) {
            return null;
        }

        const durationMs = 5200 + Math.random() * 2200;
        const followUp = this.followUpResolver?.(tappedSpot.prop, ctx) ?? null;

        return {
            durationMs,
            targetPoiId: tappedSpot.key,
            interactionSteps: [
                {
                    poiId: tappedSpot.key,
                    durationMs,
                    mode: "CASUAL",
                    followUpActivity: followUp?.activityId,
                    followUpChance: followUp?.chance,
                },
            ],
            singleSpot: true,
        };
    }

    createActivation(ctx: ActivityContext): ActivityActivation {
        const spot = this.layout.pickRandomProp();
        if (!spot) {
            return { durationMs: 3000 };
        }

        const durationMs = 5500 + Math.random() * 2500;
        const followUp = this.followUpResolver?.(spot.prop, ctx) ?? null;

        return {
            durationMs,
            targetPoiId: spot.key,
            interactionSteps: [
                {
                    poiId: spot.key,
                    durationMs,
                    mode: "CASUAL",
                    followUpActivity: followUp?.activityId,
                    followUpChance: followUp?.chance,
                },
            ],
            singleSpot: true,
        };
    }

    onTick(dtSec: number, rawStats: StatVector): void {
        rawStats.add("confidence", 0.35 * dtSec);
        rawStats.add("wellbeing", 0.2 * dtSec);
        rawStats.add("energy", -0.3 * dtSec);
    }

    shouldInterrupt(trigger: Trigger): boolean {
        return (
            trigger === Trigger.PET ||
            trigger === Trigger.SHAKE ||
            trigger === Trigger.CRASH ||
            trigger === Trigger.LOUD_NOISE
        );
    }
}
