import type {
    ActivityActivation,
    ActivityBehavior,
    ActivityContext,
} from "../../../core/contracts/ActivityBehavior";
import { Emotion } from "../../../core/contracts/Emotion";
import { Trigger } from "../../../core/contracts/Trigger";
import type { StatVector } from "../../../core/models/StatVector";
import { OrbActivity } from "./OrbActivityIds";

export class TantrumBehavior implements ActivityBehavior {
    readonly id = OrbActivity.TANTRUM;
    readonly label = "Tantrum";

    getWeight(): number {
        return 0;
    }

    shouldTriggerImmediately(ctx: ActivityContext): ActivityActivation | null {
        if (ctx.emotion === Emotion.MAD && ctx.stats.energy > 62) {
            return { durationMs: 5000 + Math.random() * 3000 };
        }
        return null;
    }

    createActivation(): ActivityActivation {
        return { durationMs: 5000 + Math.random() * 3000 };
    }

    onTick(dtSec: number, rawStats: StatVector): void {
        rawStats.add("energy", -1.8 * dtSec);
        rawStats.add("wellbeing", -0.35 * dtSec);
    }

    shouldInterrupt(trigger: Trigger): boolean {
        return (
            trigger === Trigger.PET ||
            trigger === Trigger.SCOLD ||
            trigger === Trigger.SHAKE ||
            trigger === Trigger.CRASH ||
            trigger === Trigger.LOUD_NOISE
        );
    }
}
