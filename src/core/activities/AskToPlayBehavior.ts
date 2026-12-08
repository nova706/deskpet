import { CoreActivity } from "../contracts/Activity";
import type { ActivityActivation, ActivityBehavior, ActivityContext } from "../contracts/ActivityBehavior";
import { Emotion } from "../contracts/Emotion";
import { Trigger } from "../contracts/Trigger";
import type { StatVector } from "../models/StatVector";

export class AskToPlayBehavior implements ActivityBehavior {
    readonly id = CoreActivity.ASK_TO_PLAY;
    readonly label = "Ask to Play";

    getWeight(ctx: ActivityContext): number {
        const playfulMood =
            ctx.emotion === Emotion.BORED ||
            ctx.emotion === Emotion.IDLE ||
            ctx.emotion === Emotion.CONTENT ||
            ctx.emotion === Emotion.JOYFUL;

        if (!playfulMood || ctx.stats.energy <= 45) return 0;
        return Math.max(0.2, (1.15 - ctx.independence) * 2.0);
    }

    createActivation(): ActivityActivation {
        return {
            durationMs: 9500,
            focusX: (Math.random() * 2 - 1) * 0.4,
            focusY: (Math.random() * 2 - 1) * 0.2,
        };
    }

    onTick(dtSec: number, rawStats: StatVector): void {
        rawStats.add("social", 0.15 * dtSec);
    }

    shouldInterrupt(trigger: Trigger): boolean {
        return (
            trigger === Trigger.PET ||
            trigger === Trigger.NUDGE ||
            trigger === Trigger.FEED ||
            trigger === Trigger.GIFT ||
            trigger === Trigger.SHAKE ||
            trigger === Trigger.CRASH ||
            trigger === Trigger.LOUD_NOISE
        );
    }
}
