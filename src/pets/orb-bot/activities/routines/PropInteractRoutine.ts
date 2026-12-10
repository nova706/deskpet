import type { InteractionStep } from "../../../../core/contracts/Activity";
import type { HabitatProp, PropInteractionView } from "../../../../core/contracts/HabitatProp";
import { computeInteractionStance, ResolvedSpot } from "../../../../core/habitat/HabitatLayout";
import { HabitatPropPainter } from "../../../../core/habitat/HabitatPropPainter";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class PropInteractRoutine implements OrbActivityRoutine {
    private steps: readonly InteractionStep[] = [];
    private stepIndex = 0;
    private stepElapsedSec = 0;
    private activeSpot: ResolvedSpot | null = null;
    private activeProp: HabitatProp<ActivityChoreography> | undefined;
    private baseLookAt = { yaw: 0, pitch: 0 };
    private arrived = false;
    private travelElapsedSec = 0;
    private fallbackParticleTimer = 1.8;

    constructor(private readonly propPainter: HabitatPropPainter = new HabitatPropPainter()) {}

    enter(ctx: RoutineContext): void {
        const rawSteps = ctx.snapshot.activity.interactionSteps;
        if (rawSteps && rawSteps.length > 0) {
            this.steps = rawSteps;
        } else if (ctx.snapshot.activity.targetPoiId) {
            this.steps = [{ poiId: ctx.snapshot.activity.targetPoiId, durationMs: 6000 }];
        } else {
            const fallback = ctx.layout.pickRandomProp(this.activeSpot?.key) || ctx.layout.pickSpot([], "ROAM", this.activeSpot?.key);

            this.steps = [{ poiId: fallback.key, durationMs: 6000 }];
        }

        this.stepIndex = 0;
        this.beginCurrentStep(ctx);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        const currentStep = this.steps[this.stepIndex];
        if (!currentStep || !this.activeSpot) {
            return this.idleChoreography();
        }

        const interactionView: PropInteractionView = {
            dtSec: ctx.dtSec,
            phase: ctx.phase,
            vitality: ctx.vitality,
            mode: currentStep.mode ?? "CASUAL",
            stepElapsedSec: this.stepElapsedSec,
            baseLookAt: this.baseLookAt,
            lookAt: (yaw: number, pitch: number) => ctx.navigator.lookAt(yaw, pitch),
        };

        if (!this.arrived) {
            this.travelElapsedSec += ctx.dtSec;
            if (ctx.isAtTarget(0.14) || this.travelElapsedSec > 2.6) {
                this.arrived = true;
                this.stepElapsedSec = 0;
                this.fallbackParticleTimer = 1.8;
                this.activeProp?.enterInteraction?.(interactionView);
            } else {
                return {
                    bounceY: 0,
                    roll: 0,
                    breathScale: 0,
                    squash: 0,
                    eyeOverride: "CURIOUS",
                    particleToSpawn: null,
                };
            }
        }

        this.stepElapsedSec += ctx.dtSec;
        const stepDurationSec = currentStep.durationMs / 1000;

        if (this.stepElapsedSec >= stepDurationSec && this.stepIndex + 1 < this.steps.length) {
            this.stepIndex++;
            this.beginCurrentStep(ctx);
            return this.idleChoreography();
        }

        if (this.activeProp?.updateInteraction) {
            return this.activeProp.updateInteraction(interactionView);
        }

        return this.defaultInteraction(ctx);
    }

    getActivePoiId(): string | undefined {
        return this.activeSpot?.key;
    }

    private beginCurrentStep(ctx: RoutineContext): void {
        const step = this.steps[this.stepIndex];
        if (!step) return;

        this.activeSpot = ctx.layout.getByKey(step.poiId) ?? null;
        this.activeProp = this.propPainter.getByPoiId(step.poiId) as
            | HabitatProp<ActivityChoreography>
            | undefined;
        this.arrived = false;
        this.travelElapsedSec = 0;
        this.stepElapsedSec = 0;

        if (!this.activeSpot) return;

        const isUrgent = step.mode === "URGENT";
        ctx.navigator.setHopStyle(isUrgent ? "STOMP" : "BOUNCE");

        const stance = computeInteractionStance(this.activeSpot.position);
        this.baseLookAt = stance.lookAt;

        ctx.habitat?.setTarget(stance.position, isUrgent ? 1.45 : 0.95);
        ctx.navigator.lookAt(stance.lookAt.yaw, stance.lookAt.pitch);
    }

    private defaultInteraction(ctx: RoutineContext): ActivityChoreography {
        this.fallbackParticleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.fallbackParticleTimer <= 0) {
            this.fallbackParticleTimer = 2.0;
            particleToSpawn = { symbol: "?", color: "#68e8ff" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.8) * 2.5,
            roll: Math.sin(ctx.phase * 1.5) * 0.06,
            breathScale: 0,
            squash: 0,
            eyeOverride: "CURIOUS",
            particleToSpawn,
        };
    }

    private idleChoreography(): ActivityChoreography {
        return {
            bounceY: 0,
            roll: 0,
            breathScale: 0,
            squash: 0,
            eyeOverride: null,
            particleToSpawn: null,
        };
    }
}
