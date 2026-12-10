import type { InteractionStep } from "../../../../core/contracts/Activity";
import { computeInteractionStance, type HabitatPoi } from "../../../../core/habitat/HabitatLayout";
import { HabitatPropPainter } from "../../../../core/habitat/HabitatPropPainter";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { HabitatProp, PropInteractionContext } from "../../render/props/HabitatProp";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class PropInteractRoutine implements OrbActivityRoutine {
    private steps: readonly InteractionStep[] = [];
    private stepIndex = 0;
    private stepElapsedSec = 0;
    private activePoi: HabitatPoi | null = null;
    private activeProp: HabitatProp | undefined;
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
            const fallback = ctx.layout.pickRandom("INVESTIGATE");
            this.steps = [{ poiId: fallback.id, durationMs: 6000 }];
        }

        this.stepIndex = 0;
        this.beginCurrentStep(ctx);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        const currentStep = this.steps[this.stepIndex];
        if (!currentStep || !this.activePoi) {
            return this.idleChoreography();
        }

        const interactionCtx: PropInteractionContext = {
            ...ctx,
            mode: currentStep.mode ?? "CASUAL",
            stepElapsedSec: this.stepElapsedSec,
            baseLookAt: this.baseLookAt,
        };

        if (!this.arrived) {
            this.travelElapsedSec += ctx.dtSec;
            if (ctx.isAtTarget(0.14) || this.travelElapsedSec > 2.6) {
                this.arrived = true;
                this.stepElapsedSec = 0;
                this.fallbackParticleTimer = 1.8;
                this.activeProp?.enterInteraction?.(interactionCtx);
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
            return this.activeProp.updateInteraction(interactionCtx);
        }

        return this.defaultInteraction(ctx);
    }

    getActivePoiId(): string | undefined {
        return this.activePoi?.id;
    }

    private beginCurrentStep(ctx: RoutineContext): void {
        const step = this.steps[this.stepIndex];
        if (!step) return;

        this.activePoi = ctx.layout.getById(step.poiId) ?? null;
        this.activeProp = this.propPainter.getByPoiId(step.poiId);
        this.arrived = false;
        this.travelElapsedSec = 0;
        this.stepElapsedSec = 0;

        if (!this.activePoi) return;

        const isUrgent = step.mode === "URGENT";
        ctx.navigator.setHopStyle(isUrgent ? "STOMP" : "BOUNCE");

        const stance = computeInteractionStance(this.activePoi.position);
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
