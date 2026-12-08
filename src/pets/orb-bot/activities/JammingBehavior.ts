import type {
    ActivityActivation,
    ActivityBehavior,
    ActivityContext,
} from "../../../core/contracts/ActivityBehavior";
import { Trigger } from "../../../core/contracts/Trigger";
import type { StatVector } from "../../../core/models/StatVector";
import { OrbActivity } from "./OrbActivityIds";

export class JammingBehavior implements ActivityBehavior {
    readonly id = OrbActivity.JAMMING;
    readonly label = "Jamming";

    getWeight(): number {
        return 0;
    }

    shouldTriggerImmediately(ctx: ActivityContext): ActivityActivation | null {
        if (ctx.sustainedMusicMs >= 2000 && ctx.stats.energy > 28) {
            return { durationMs: 10_000 + Math.random() * 6000 };
        }
        return null;
    }

    createActivation(): ActivityActivation {
        return { durationMs: 10_000 + Math.random() * 6000 };
    }

    onTick(dtSec: number, rawStats: StatVector): void {
        rawStats.add("wellbeing", 0.5 * dtSec);
        rawStats.add("social", 0.4 * dtSec);
        rawStats.add("energy", -0.3 * dtSec);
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
