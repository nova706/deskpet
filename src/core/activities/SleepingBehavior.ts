import { CoreActivity } from "../contracts/Activity";
import type { ActivityActivation, ActivityBehavior, ActivityContext } from "../contracts/ActivityBehavior";
import { Trigger } from "../contracts/Trigger";
import type { StatVector } from "../models/StatVector";

export class SleepingBehavior implements ActivityBehavior {
    readonly id = CoreActivity.SLEEPING;
    readonly label = "Sleeping";

    getWeight(): number {
        return 0; // Triggered by low energy or NAP trigger rather than random idle roll
    }

    shouldTriggerImmediately(ctx: ActivityContext): ActivityActivation | null {
        const canSleep = ctx.battery >= 0.15 || ctx.charging;
        if (canSleep && ctx.stats.energy < 16) {
            return { durationMs: 60_000 };
        }
        return null;
    }

    onStimulus(
        trigger: Trigger,
        _payload: null,
        _current: string,
        ctx: ActivityContext,
    ): ActivityActivation | null {
        const canSleep = ctx.battery >= 0.15 || ctx.charging;
        if (trigger === Trigger.NAP && canSleep) {
            return { durationMs: 60_000 };
        }
        return null;
    }

    createActivation(): ActivityActivation {
        return { durationMs: 60_000 };
    }

    onTick(dtSec: number, rawStats: StatVector, ctx: ActivityContext): void {
        const regenRate = ctx.charging ? 6.5 : 3.5;
        rawStats.add("energy", regenRate * dtSec);
        rawStats.add("wellbeing", 0.4 * dtSec);
    }

    shouldInterrupt(trigger: Trigger): boolean {
        return trigger !== Trigger.IGNORE_TICK && trigger !== Trigger.NAP;
    }
}
