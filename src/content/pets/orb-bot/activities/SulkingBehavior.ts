import type { ActivityContext, MutableStatView } from "../../../../contracts/ActivityBehavior";
import { Emotion } from "../../../../contracts/Emotion";
import { Trigger } from "../../../../contracts/Trigger";
import { BaseActivityBehavior } from "../../../../engine/activities/BaseActivityBehavior";
import { OrbActivity } from "./OrbActivityIds";

export class SulkingBehavior extends BaseActivityBehavior {
    readonly id = OrbActivity.SULKING;
    readonly label = "Sulking";
    protected override readonly defaultDurationRangeMs = [12_000, 19_000] as const;
    protected override readonly extraInterrupts = [Trigger.PRAISE] as const;

    getWeight(ctx: ActivityContext): number {
        const sadMood =
            ctx.emotion === Emotion.HURT ||
            ctx.emotion === Emotion.DEPRESSED ||
            ctx.emotion === Emotion.DESPAIR;

        return sadMood ? 4.0 + ctx.independence * 2.0 : 0;
    }

    onTick(dtSec: number, rawStats: MutableStatView): void {
        this.applyStatRates(dtSec, rawStats, { social: -0.2 });
    }
}
