import { CoreActivity } from "../../contracts/Activity";
import type { ActivityActivation, ActivityContext, MutableStatView } from "../../contracts/ActivityBehavior";
import { Emotion } from "../../contracts/Emotion";
import { Trigger, type TriggerPayload } from "../../contracts/Trigger";
import { BaseActivityBehavior } from "./BaseActivityBehavior";

export class AtGlassBehavior extends BaseActivityBehavior {
    readonly id = CoreActivity.AT_GLASS;
    readonly label = "At Glass";
    protected override readonly defaultDurationRangeMs = [7000, 12000] as const;
    protected override readonly extraInterrupts = [Trigger.NUDGE] as const;

    getWeight(ctx: ActivityContext): number {
        if (ctx.emotion === Emotion.MAD || ctx.emotion === Emotion.TIRED || ctx.stats.energy <= 30) {
            return 0;
        }
        const socialNeed = Math.max(0, (60 - ctx.stats.social) / 30);
        return Math.max(0.1, (1.5 - ctx.independence) * 1.8 + socialNeed);
    }

    onStimulus(
        trigger: Trigger,
        payload: TriggerPayload | null,
        current: string,
        ctx: ActivityContext,
    ): ActivityActivation | null {
        if (trigger !== Trigger.GLASS_KNOCK) return null;

        if (current === "SULKING" && ctx.independence > 0.65 && Math.random() < 0.7) {
            return null;
        }

        return {
            durationMs: 7000 + Math.random() * 4000,
            focusX: payload?.x ?? 0,
            focusY: payload?.y ?? 0,
        };
    }

    override createActivation(ctx: ActivityContext): ActivityActivation {
        return {
            ...super.createActivation(ctx),
            focusX: (Math.random() * 2 - 1) * 0.45,
            focusY: (Math.random() * 2 - 1) * 0.25,
        };
    }

    onTick(dtSec: number, rawStats: MutableStatView): void {
        this.applyStatRates(dtSec, rawStats, { social: 0.35 });
    }
}
