import { CoreActivity, type ActivityId, type ActivityState } from "../../contracts/Activity";
import type { ActivityActivation, ActivityBehavior, ActivityContext } from "../../contracts/ActivityBehavior";
import { Trigger, type TriggerPayload } from "../../contracts/Trigger";
import type { StatVector } from "./StatVector";

export class ActivityDirector {
    private readonly behaviors = new Map<ActivityId, ActivityBehavior>();
    private current: ActivityId = CoreActivity.NONE;
    private previous: ActivityId = CoreActivity.NONE;
    private forced: ActivityId | null = null;

    private elapsedMs = 0;
    private remainingMs = 0;
    private nextActivityTimerMs = 9000 + Math.random() * 10_000;
    private restlessTimerMs = 6000;
    private wasInterrupted = false;
    private activation: ActivityActivation | null = null;

    constructor(behaviors: ActivityBehavior[] = []) {
        this.registerAll(behaviors);
    }

    registerAll(behaviors: ActivityBehavior[]): void {
        this.behaviors.clear();
        for (const b of behaviors) {
            this.behaviors.set(b.id, b);
        }
    }

    getRegisteredList(): Array<{ id: ActivityId; label: string }> {
        return Array.from(this.behaviors.values()).map((b) => ({ id: b.id, label: b.label }));
    }

    getCurrent(): ActivityId {
        return this.current;
    }

    getPrevious(): ActivityId {
        return this.previous;
    }

    getState(): ActivityState {
        const label =
            this.current === CoreActivity.NONE
                ? "NONE"
                : this.behaviors.get(this.current)?.label ?? this.current;

        return {
            type: this.current,
            label,
            elapsedMs: this.elapsedMs,
            interrupted: this.wasInterrupted,
            focusX: this.activation?.focusX,
            focusY: this.activation?.focusY,
            targetPoiId: this.activation?.targetPoiId,
            singleSpot: this.activation?.singleSpot,
            interactionSteps: this.activation?.interactionSteps,
        };
    }

    forceActivity(activityId: ActivityId | null): void {
        if (!activityId || activityId === CoreActivity.NONE) {
            this.forced = null;
            this.stopActivity(true, 0.5);
            return;
        }

        this.forced = activityId;
        this.startActivity(activityId, { durationMs: 15_000, focusX: 0, focusY: 0 });
    }

    onStimulus(
        trigger: Trigger,
        ctx: ActivityContext,
        payload: TriggerPayload | null = null,
    ): { wokeFromSleep: boolean } {
        let wokeFromSleep = false;

        if (trigger === Trigger.IGNORE_TICK || this.forced) {
            return { wokeFromSleep };
        }

        // 1. Check if any registered behavior wants to react directly to this stimulus
        for (const behavior of this.behaviors.values()) {
            const nextActivation = behavior.onStimulus?.(trigger, payload, this.current, ctx);
            if (nextActivation) {
                if (this.current === CoreActivity.SLEEPING && behavior.id !== CoreActivity.SLEEPING) {
                    wokeFromSleep = true;
                }
                this.startActivity(behavior.id, nextActivation);
                return { wokeFromSleep };
            }
        }

        // 2. Otherwise check if the currently running behavior should be interrupted
        if (this.current !== CoreActivity.NONE) {
            const activeBehavior = this.behaviors.get(this.current);
            if (!activeBehavior || activeBehavior.shouldInterrupt(trigger, ctx.independence)) {
                if (this.current === CoreActivity.SLEEPING) {
                    wokeFromSleep = true;
                }
                this.stopActivity(true, ctx.independence);
            }
        }

        return { wokeFromSleep };
    }

    update(
        dtMs: number,
        rawStats: StatVector,
        ctx: ActivityContext,
        inGame: boolean,
    ): { criticalBatteryWake: boolean; restlessWake: boolean } {
        this.previous = this.current;
        this.wasInterrupted = false;
        let criticalBatteryWake = false;
        let restlessWake = false;

        const dtSec = dtMs / 1000;
        const canSleep = ctx.battery >= 0.15 || ctx.charging;

        if (inGame) {
            if (this.current !== CoreActivity.NONE) {
                this.stopActivity(false, ctx.independence);
            }
            return { criticalBatteryWake, restlessWake };
        }

        if (this.forced) {
            this.current = this.forced;
            this.elapsedMs += dtMs;
            return { criticalBatteryWake, restlessWake };
        }

        // 1. Tick currently active behavior
        if (this.current !== CoreActivity.NONE) {
            this.elapsedMs += dtMs;
            this.remainingMs -= dtMs;

            const activeBehavior = this.behaviors.get(this.current);
            activeBehavior?.onTick?.(dtSec, rawStats, ctx);

            if (this.current === CoreActivity.SLEEPING) {
                if (!canSleep) {
                    this.stopActivity(true, ctx.independence);
                    return { criticalBatteryWake: true, restlessWake };
                }

                if (rawStats.energy >= 85) {
                    this.stopActivity(false, ctx.independence);
                    return { criticalBatteryWake, restlessWake };
                }

                if (ctx.battery < 0.25 && !ctx.charging) {
                    this.restlessTimerMs -= dtMs;
                    if (this.restlessTimerMs <= 0) {
                        this.stopActivity(true, ctx.independence);
                        this.restlessTimerMs = 5000 + Math.random() * 4000;
                        return { criticalBatteryWake, restlessWake: true };
                    }
                }
            } else if (this.remainingMs <= 0) {
                const steps = this.activation?.interactionSteps;
                const lastStep = steps && steps.length > 0 ? steps[steps.length - 1] : undefined;
                const followUpId = lastStep?.followUpActivity;
                const chance = lastStep?.followUpChance ?? 1.0;

                if (followUpId && Math.random() <= chance) {
                    const followUpBehavior = this.behaviors.get(followUpId);
                    if (followUpBehavior) {
                        this.startActivity(followUpId, followUpBehavior.createActivation(ctx));
                        return { criticalBatteryWake, restlessWake };
                    }
                }

                this.stopActivity(false, ctx.independence);
            }

            return { criticalBatteryWake, restlessWake };
        }

        // 2. Check immediate / reactive triggers (e.g. low-energy sleep, music jamming, tantrum)
        for (const behavior of this.behaviors.values()) {
            const immediate = behavior.shouldTriggerImmediately?.(ctx);
            if (immediate) {
                this.startActivity(behavior.id, immediate);
                return { criticalBatteryWake, restlessWake };
            }
        }

        // 3. Roll weighted spontaneous activity when randomized idle timer expires
        this.nextActivityTimerMs = Math.max(0, this.nextActivityTimerMs - dtMs);
        if (this.nextActivityTimerMs > 0) {
            return { criticalBatteryWake, restlessWake };
        }

        const candidates: Array<{ behavior: ActivityBehavior; weight: number }> = [];
        for (const behavior of this.behaviors.values()) {
            const w = Math.max(0, behavior.getWeight(ctx));
            if (w > 0) candidates.push({ behavior, weight: w });
        }

        const stayIdleWeight = 1.5 + ctx.independence * 2.5;
        const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0) + stayIdleWeight;

        let roll = Math.random() * totalWeight;
        for (const c of candidates) {
            if (roll < c.weight) {
                this.startActivity(c.behavior.id, c.behavior.createActivation(ctx));
                return { criticalBatteryWake, restlessWake };
            }
            roll -= c.weight;
        }

        this.rollNextIdleWindow(ctx.independence, false);

        return { criticalBatteryWake, restlessWake };
    }

    private startActivity(id: ActivityId, activation: ActivityActivation): void {
        this.current = id;
        this.elapsedMs = 0;
        this.remainingMs = activation.durationMs;
        this.activation = activation;
    }

    private stopActivity(interrupted: boolean, independence: number): void {
        this.current = CoreActivity.NONE;
        this.elapsedMs = 0;
        this.remainingMs = 0;
        this.wasInterrupted = interrupted;
        this.activation = null;

        this.rollNextIdleWindow(independence, interrupted);
    }

    private rollNextIdleWindow(independence: number, interrupted: boolean): void {
        const minMs = interrupted ? 10_000 : 12_000;
        const maxMs = interrupted ? 20_000 : 28_000;
        const raw = minMs + Math.random() * (maxMs - minMs);
        this.nextActivityTimerMs = raw * (0.7 + independence * 0.9);
    }
}
