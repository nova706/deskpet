import { CoreActivity } from "../../contracts/Activity";
import type { ActivityActivation, ActivityContext, MutableStatView } from "../../contracts/ActivityBehavior";
import { Emotion } from "../../contracts/Emotion";
import { Trigger } from "../../contracts/Trigger";
import { BaseActivityBehavior } from "./BaseActivityBehavior";

export class AskToPlayBehavior extends BaseActivityBehavior {
    readonly id = CoreActivity.ASK_TO_PLAY;
    readonly label = "Ask to Play";
    protected override readonly defaultDurationRangeMs = [9500, 9500] as const;
    protected override readonly extraInterrupts = [Trigger.NUDGE] as const;

    getWeight(ctx: ActivityContext): number {
        const playfulMood =
            ctx.emotion === Emotion.BORED ||
            ctx.emotion === Emotion.IDLE ||
            ctx.emotion === Emotion.CONTENT ||
            ctx.emotion === Emotion.JOYFUL;

        if (!playfulMood || ctx.stats.energy <= 45) return 0;
        return Math.max(0.2, (1.15 - ctx.independence) * 2.0);
    }

    override createActivation(ctx: ActivityContext): ActivityActivation {
        return {
            ...super.createActivation(ctx),
            focusX: (Math.random() * 2 - 1) * 0.4,
            focusY: (Math.random() * 2 - 1) * 0.2,
        };
    }

    onTick(dtSec: number, rawStats: MutableStatView): void {
        this.applyStatRates(dtSec, rawStats, { social: 0.15 });
    }
}
