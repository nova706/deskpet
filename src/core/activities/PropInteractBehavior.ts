import { CoreActivity, type ActivityId } from "../contracts/Activity";
import type { ActivityActivation, ActivityBehavior, ActivityContext } from "../contracts/ActivityBehavior";
import { Emotion } from "../contracts/Emotion";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../contracts/HardwareHAL";
import { Trigger, type TriggerPayload } from "../contracts/Trigger";
import { HabitatLayout } from "../models/HabitatLayout";
import type { StatVector } from "../models/StatVector";

export class PropInteractBehavior implements ActivityBehavior {
    readonly id = CoreActivity.INTERACTING;
    readonly label = "Interacting";

    constructor(private readonly layout = new HabitatLayout()) {}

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
        const tappedPoi = this.layout.findNearestLandmark(
            payload.x,
            payload.y,
            DISPLAY_WIDTH,
            DISPLAY_HEIGHT,
            72,
            camX,
        );

        if (!tappedPoi) {
            return null;
        }

        const interestChance =
            current === CoreActivity.INTERACTING || current === CoreActivity.INVESTIGATING
                ? Math.max(0.45, 0.96 - ctx.independence * 0.25)
                : Math.max(0.35, 0.90 - ctx.independence * 0.35);

        if (Math.random() > interestChance) {
            return null;
        }

        const durationMs = 5200 + Math.random() * 2200;
        const followUp = this.resolveFollowUp(tappedPoi.id, ctx);

        return {
            durationMs,
            targetPoiId: tappedPoi.id,
            interactionSteps: [
                {
                    poiId: tappedPoi.id,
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
        const poi = this.layout.pickRandom("INVESTIGATE");
        const durationMs = 5500 + Math.random() * 2500;
        const followUp = this.resolveFollowUp(poi.id, ctx);

        return {
            durationMs,
            targetPoiId: poi.id,
            interactionSteps: [
                {
                    poiId: poi.id,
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

    private resolveFollowUp(
        poiId: string,
        ctx: ActivityContext,
    ): { activityId: ActivityId; chance: number } | null {
        if (poiId === "inv-arcade-screen" && ctx.stats.energy > 35 && ctx.emotion !== Emotion.MAD) {
            const socialBoost = ctx.stats.social < 55 ? 0.25 : 0;
            return { activityId: CoreActivity.ASK_TO_PLAY, chance: Math.min(0.85, 0.4 + socialBoost) };
        }
        if (poiId === "inv-speaker-eq" && ctx.stats.energy > 35) {
            return { activityId: "JAMMING", chance: 0.45 };
        }
        if (poiId === "sleep-nest-main" && ctx.stats.energy < 60) {
            return { activityId: CoreActivity.SLEEPING, chance: 0.65 };
        }
        return null;
    }
}
