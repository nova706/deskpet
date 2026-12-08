import type {
    ActivityActivation,
    ActivityBehavior,
    ActivityContext,
} from "../../../core/contracts/ActivityBehavior";
import { Emotion } from "../../../core/contracts/Emotion";
import { Trigger } from "../../../core/contracts/Trigger";
import type { StatVector } from "../../../core/models/StatVector";
import { OrbActivity } from "./OrbActivityIds";

export class ZoomiesBehavior implements ActivityBehavior {
    readonly id = OrbActivity.ZOOMIES;
    readonly label = "Zoomies";

    getWeight(ctx: ActivityContext): number {
        const upbeat =
            ctx.emotion === Emotion.JOYFUL ||
            ctx.emotion === Emotion.CONTENT ||
            ctx.emotion === Emotion.INTIMATE;

        if (!upbeat || ctx.stats.energy < 76) return 0;
        return 1.4 + (ctx.stats.energy - 76) * 0.08;
    }

    createActivation(): ActivityActivation {
        return { durationMs: 5500 + Math.random() * 3500 };
    }

    onTick(dtSec: number, rawStats: StatVector): void {
        rawStats.add("wellbeing", 0.6 * dtSec);
        rawStats.add("confidence", 0.35 * dtSec);
        rawStats.add("energy", -1.4 * dtSec);
    }

    shouldInterrupt(trigger: Trigger): boolean {
        return (
            trigger === Trigger.PET ||
            trigger === Trigger.FEED ||
            trigger === Trigger.GIFT ||
            trigger === Trigger.SCOLD ||
            trigger === Trigger.SHAKE ||
            trigger === Trigger.CRASH ||
            trigger === Trigger.LOUD_NOISE
        );
    }
}
