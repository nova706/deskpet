import type { ActivityActivation, ActivityContext, MutableStatView } from "../../../../contracts/ActivityBehavior";
import { Emotion } from "../../../../contracts/Emotion";
import { Trigger } from "../../../../contracts/Trigger";
import { BaseActivityBehavior } from "../../../../engine/activities/BaseActivityBehavior";
import { OrbActivity } from "./OrbActivityIds";

export class TantrumBehavior extends BaseActivityBehavior {
    readonly id = OrbActivity.TANTRUM;
    readonly label = "Tantrum";
    protected override readonly defaultDurationRangeMs = [5000, 8000] as const;
    protected override readonly extraInterrupts = [Trigger.SCOLD] as const;

    getWeight(): number {
        return 0;
    }

    shouldTriggerImmediately(ctx: ActivityContext): ActivityActivation | null {
        return ctx.emotion === Emotion.MAD && ctx.stats.energy > 62 ? this.createActivation(ctx) : null;
    }

    onTick(dtSec: number, rawStats: MutableStatView): void {
        this.applyStatRates(dtSec, rawStats, { energy: -1.8, wellbeing: -0.35 });
    }
}
