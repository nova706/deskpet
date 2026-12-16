import type { ActivityContext, MutableStatView } from "../../../../contracts/ActivityBehavior";
import { Emotion } from "../../../../contracts/Emotion";
import { Trigger } from "../../../../contracts/Trigger";
import { BaseActivityBehavior } from "../../../../engine/activities/BaseActivityBehavior";
import { OrbActivity } from "./OrbActivityIds";

export class ZoomiesBehavior extends BaseActivityBehavior {
    readonly id = OrbActivity.ZOOMIES;
    readonly label = "Zoomies";
    protected override readonly defaultDurationRangeMs = [5500, 9000] as const;
    protected override readonly extraInterrupts = [Trigger.SCOLD] as const;

    getWeight(ctx: ActivityContext): number {
        const upbeat =
            ctx.emotion === Emotion.JOYFUL ||
            ctx.emotion === Emotion.CONTENT ||
            ctx.emotion === Emotion.INTIMATE;

        if (!upbeat || ctx.stats.energy < 76) return 0;
        return 1.4 + (ctx.stats.energy - 76) * 0.08;
    }

    onTick(dtSec: number, rawStats: MutableStatView): void {
        this.applyStatRates(dtSec, rawStats, {
            wellbeing: 0.6,
            confidence: 0.35,
            energy: -1.4,
        });
    }
}
