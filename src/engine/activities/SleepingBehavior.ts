import { CoreActivity } from "../../contracts/Activity";
import type { ActivityActivation, ActivityContext, MutableStatView } from "../../contracts/ActivityBehavior";
import { Trigger } from "../../contracts/Trigger";
import { BaseActivityBehavior } from "./BaseActivityBehavior";

export class SleepingBehavior extends BaseActivityBehavior {
    readonly id = CoreActivity.SLEEPING;
    readonly label = "Sleeping";
    protected override readonly defaultDurationRangeMs = [60_000, 60_000] as const;

    getWeight(): number {
        return 0;
    }

    shouldTriggerImmediately(ctx: ActivityContext): ActivityActivation | null {
        const canSleep = ctx.battery >= 0.15 || ctx.charging;
        return canSleep && ctx.stats.energy < 16 ? this.createActivation(ctx) : null;
    }

    onStimulus(trigger: Trigger, _payload: null, _current: string, ctx: ActivityContext): ActivityActivation | null {
        const canSleep = ctx.battery >= 0.15 || ctx.charging;
        return trigger === Trigger.NAP && canSleep ? this.createActivation(ctx) : null;
    }

    onTick(dtSec: number, rawStats: MutableStatView, ctx: ActivityContext): void {
        this.applyStatRates(dtSec, rawStats, {
            energy: ctx.charging ? 6.5 : 3.5,
            wellbeing: 0.4,
        });
    }

    override shouldInterrupt(trigger: Trigger): boolean {
        return trigger !== Trigger.IGNORE_TICK && trigger !== Trigger.NAP;
    }
}
