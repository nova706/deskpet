import type { ActivityActivation, ActivityContext, MutableStatView } from "../../../../contracts/ActivityBehavior";
import { Trigger } from "../../../../contracts/Trigger";
import { BaseActivityBehavior } from "../../../../engine/activities/BaseActivityBehavior";
import { OrbActivity } from "./OrbActivityIds";

export class JammingBehavior extends BaseActivityBehavior {
    readonly id = OrbActivity.JAMMING;
    readonly label = "Jamming";
    protected override readonly defaultDurationRangeMs = [10_000, 16_000] as const;
    protected override readonly extraInterrupts = [Trigger.NUDGE] as const;

    getWeight(): number {
        return 0;
    }

    shouldTriggerImmediately(ctx: ActivityContext): ActivityActivation | null {
        return ctx.sustainedMusicMs >= 2000 && ctx.stats.energy > 28 ? this.createActivation(ctx) : null;
    }

    onTick(dtSec: number, rawStats: MutableStatView): void {
        this.applyStatRates(dtSec, rawStats, {
            wellbeing: 0.5,
            social: 0.4,
            energy: -0.3,
        });
    }
}
