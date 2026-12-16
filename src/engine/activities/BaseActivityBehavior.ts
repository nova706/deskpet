import type { ActivityId } from "../../contracts/Activity";
import type {
    ActivityActivation,
    ActivityBehavior,
    ActivityContext,
    MutableStatView,
} from "../../contracts/ActivityBehavior";
import type { StatKey } from "../../contracts/PersonalityTuning";
import { Trigger } from "../../contracts/Trigger";

export abstract class BaseActivityBehavior implements ActivityBehavior {
    abstract readonly id: ActivityId;
    abstract readonly label: string;

    protected readonly defaultDurationRangeMs: readonly [number, number] = [0, 0];
    protected readonly interruptOnPet: boolean = true;
    protected readonly extraInterrupts: readonly Trigger[] = [];

    abstract getWeight(ctx: ActivityContext): number;

    createActivation(_ctx: ActivityContext): ActivityActivation {
        const [minMs, maxMs] = this.defaultDurationRangeMs;
        return {
            durationMs: minMs + Math.random() * Math.max(0, maxMs - minMs),
        };
    }

    shouldInterrupt(trigger: Trigger, _independence: number): boolean {
        if (
            trigger === Trigger.CRASH ||
            trigger === Trigger.SHAKE ||
            trigger === Trigger.LOUD_NOISE
        ) {
            return true;
        }
        if (this.interruptOnPet && trigger === Trigger.PET) {
            return true;
        }
        return this.extraInterrupts.includes(trigger);
    }

    protected applyStatRates(
        dtSec: number,
        rawStats: MutableStatView,
        rates: Partial<Record<StatKey, number>>,
    ): void {
        for (const key of Object.keys(rates) as StatKey[]) {
            const rate = rates[key];
            if (rate !== undefined && rate !== 0) {
                rawStats.add(key, rate * dtSec);
            }
        }
    }
}
