import { CoreActivity } from "../../contracts/Activity";
import type { ActivityActivation, ActivityContext, MutableStatView } from "../../contracts/ActivityBehavior";
import { Emotion } from "../../contracts/Emotion";
import { Trigger, type TriggerPayload } from "../../contracts/Trigger";
import { BaseActivityBehavior } from "./BaseActivityBehavior";

export class InvestigatingBehavior extends BaseActivityBehavior {
    readonly id = CoreActivity.INVESTIGATING;
    readonly label = "Investigating";
    protected override readonly defaultDurationRangeMs = [9000, 15000] as const;

    getWeight(ctx: ActivityContext): number {
        const validMood =
            ctx.emotion === Emotion.CONTENT ||
            ctx.emotion === Emotion.IDLE ||
            ctx.emotion === Emotion.BORED ||
            ctx.emotion === Emotion.PEACEFUL ||
            ctx.emotion === Emotion.JOYFUL;

        if (!validMood || ctx.stats.energy <= 35) return 0;
        return 1.2 + ctx.independence * 2.5;
    }

    onStimulus(
        trigger: Trigger,
        payload: TriggerPayload | null,
        current: string,
        ctx: ActivityContext,
    ): ActivityActivation | null {
        if (trigger !== Trigger.NUDGE || payload?.x === undefined || payload?.y === undefined) {
            return null;
        }
        if (
            current !== CoreActivity.NONE &&
            current !== CoreActivity.INVESTIGATING &&
            current !== CoreActivity.INTERACTING
        ) {
            return null;
        }

        const interestChance =
            current === CoreActivity.INVESTIGATING
                ? Math.max(0.35, 0.95 - ctx.independence * 0.35)
                : Math.max(0.25, 0.85 - ctx.independence * 0.45);

        if (Math.random() > interestChance) return null;

        return {
            durationMs: 4500 + Math.random() * 1800,
            focusX: payload.x,
            focusY: payload.y,
            singleSpot: true,
        };
    }

    override createActivation(ctx: ActivityContext): ActivityActivation {
        return { ...super.createActivation(ctx), singleSpot: false };
    }

    onTick(dtSec: number, rawStats: MutableStatView): void {
        this.applyStatRates(dtSec, rawStats, { confidence: 0.3, energy: -0.35 });
    }
}
