import { CoreActivity } from "../contracts/Activity";
import type { ActivityActivation, ActivityBehavior, ActivityContext } from "../contracts/ActivityBehavior";
import { Emotion } from "../contracts/Emotion";
import { Trigger, type TriggerPayload } from "../contracts/Trigger";
import type { StatVector } from "../models/StatVector";

export class AtGlassBehavior implements ActivityBehavior {
    readonly id = CoreActivity.AT_GLASS;
    readonly label = "At Glass";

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

        // Stubbornly independent sulking pets might ignore a knock
        if (current === "SULKING" && ctx.independence > 0.65 && Math.random() < 0.7) {
            return null;
        }

        return {
            durationMs: 7000 + Math.random() * 4000,
            focusX: payload?.x ?? 0,
            focusY: payload?.y ?? 0,
        };
    }

    createActivation(): ActivityActivation {
        return {
            durationMs: 7000 + Math.random() * 5000,
            focusX: (Math.random() * 2 - 1) * 0.45,
            focusY: (Math.random() * 2 - 1) * 0.25,
        };
    }

    onTick(dtSec: number, rawStats: StatVector): void {
        rawStats.add("social", 0.35 * dtSec);
    }

    shouldInterrupt(trigger: Trigger): boolean {
        return (
            trigger === Trigger.PET ||
            trigger === Trigger.NUDGE ||
            trigger === Trigger.FEED ||
            trigger === Trigger.GIFT ||
            trigger === Trigger.SHAKE ||
            trigger === Trigger.CRASH ||
            trigger === Trigger.LOUD_NOISE
        );
    }
}
