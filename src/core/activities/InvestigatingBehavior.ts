import { CoreActivity } from "../contracts/Activity";
import type { ActivityActivation, ActivityBehavior, ActivityContext } from "../contracts/ActivityBehavior";
import { Emotion } from "../contracts/Emotion";
import { Trigger, type TriggerPayload } from "../contracts/Trigger";
import type { StatVector } from "../models/StatVector";

export class InvestigatingBehavior implements ActivityBehavior {
    readonly id = CoreActivity.INVESTIGATING;
    readonly label = "Investigating";

    constructor() { }

    getWeight(ctx: ActivityContext): number {
        const validMood =
            ctx.emotion === Emotion.CONTENT ||
            ctx.emotion === Emotion.IDLE ||
            ctx.emotion === Emotion.BORED ||
            ctx.emotion === Emotion.PEACEFUL ||
            ctx.emotion === Emotion.JOYFUL;

        if (!validMood || ctx.stats.energy <= 35) return 0;
        return 1.2 + ctx.independence * 2.5;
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

        const interestChance =
            current === CoreActivity.INVESTIGATING
                ? Math.max(0.35, 0.95 - ctx.independence * 0.35)
                : Math.max(0.25, 0.85 - ctx.independence * 0.45);

        if (Math.random() > interestChance) {
            return null;
        }

        return {
            durationMs: 4500 + Math.random() * 1800,
            focusX: payload.x,
            focusY: payload.y,
            singleSpot: true,
        };
    }

    createActivation(): ActivityActivation {
        return {
            durationMs: 9000 + Math.random() * 6000,
            singleSpot: false,
        };
    }

    onTick(dtSec: number, rawStats: StatVector): void {
        rawStats.add("confidence", 0.3 * dtSec);
        rawStats.add("energy", -0.35 * dtSec);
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
