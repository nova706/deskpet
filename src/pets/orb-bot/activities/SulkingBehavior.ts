import type {
    ActivityActivation,
    ActivityBehavior,
    ActivityContext,
} from "../../../core/contracts/ActivityBehavior";
import { Emotion } from "../../../core/contracts/Emotion";
import { Trigger } from "../../../core/contracts/Trigger";
import type { StatVector } from "../../../core/models/StatVector";
import { OrbActivity } from "./OrbActivityIds";

export class SulkingBehavior implements ActivityBehavior {
    readonly id = OrbActivity.SULKING;
    readonly label = "Sulking";

    getWeight(ctx: ActivityContext): number {
        const sadMood =
            ctx.emotion === Emotion.HURT ||
            ctx.emotion === Emotion.DEPRESSED ||
            ctx.emotion === Emotion.DESPAIR;

        if (!sadMood) return 0;
        return 4.0 + ctx.independence * 2.0;
    }

    createActivation(): ActivityActivation {
        return { durationMs: 12_000 + Math.random() * 7000 };
    }

    onTick(dtSec: number, rawStats: StatVector): void {
        rawStats.add("social", -0.2 * dtSec);
    }

    shouldInterrupt(trigger: Trigger): boolean {
        return (
            trigger === Trigger.PET ||
            trigger === Trigger.PRAISE ||
            trigger === Trigger.GIFT ||
            trigger === Trigger.FEED ||
            trigger === Trigger.SHAKE ||
            trigger === Trigger.CRASH ||
            trigger === Trigger.LOUD_NOISE
        );
    }
}
