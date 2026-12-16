import { CoreActivity, type ActivityId } from "../../contracts/Activity";
import type { PersonalityTuning, StatKey } from "../../contracts/PersonalityTuning";
import { Trigger } from "../../contracts/Trigger";
import { STAT_KEYS, StatVector } from "./StatVector";
import type { TriggerCatalog } from "./TriggerCatalog";

export class StatSimulator {
    readonly raw = new StatVector();
    readonly smooth = new StatVector();
    private ignoreTimerMs = 0;

    setStat(key: StatKey, value: number): void {
        this.raw.set(key, value);
        this.smooth.set(key, value);
    }

    applyTriggerDelta(t: Trigger, catalog: TriggerCatalog, tuning: PersonalityTuning): void {
        const multiplier = tuning.triggerMultiplier[t] ?? 1;
        const delta = catalog.getDelta(t);
        for (const key of STAT_KEYS) {
            const amount = delta[key];
            if (amount !== undefined) {
                this.raw.add(key, amount * multiplier);
            }
        }
    }

    update(
        dtSec: number,
        dtMs: number,
        battery: number,
        charging: boolean,
        currentActivity: ActivityId,
        catalog: TriggerCatalog,
        tuning: PersonalityTuning,
        onIgnoreTick: () => void,
    ): void {
        if (currentActivity !== CoreActivity.SLEEPING) {
            for (const key of STAT_KEYS) {
                const mult = tuning.driftMultiplier[key] ?? 1;
                this.raw.add(key, catalog.baseDrift[key] * mult * dtSec);
            }

            if (battery < 0.2 && !charging) {
                const severity = (0.2 - battery) / 0.2;
                const drainMult = (tuning.lowBatteryDrainMultiplier ?? 1) * (0.5 + severity);
                this.raw.add("wellbeing", -0.25 * drainMult * dtSec);
                this.raw.add("confidence", -0.12 * drainMult * dtSec);
            }

            const energyTarget = (charging ? Math.max(battery, 0.65) : battery) * 100;
            const energyRate = charging ? 0.06 : 0.025;
            this.raw.add(
                "energy",
                (energyTarget - this.raw.energy) * Math.min(1, energyRate * dtSec),
            );

            this.ignoreTimerMs += dtMs;
            if (this.ignoreTimerMs >= 15_000) {
                this.ignoreTimerMs = 0;
                onIgnoreTick();
            }
        }

        const alpha = 1 - Math.exp(-dtSec / tuning.tauSeconds);
        for (const key of STAT_KEYS) {
            this.smooth.add(key, (this.raw[key] - this.smooth[key]) * alpha);
        }
    }
}
