import type { InteractionStep } from "../../../../core/contracts/Activity";
import type { HabitatProp, PropInteractionView } from "../../../../core/contracts/HabitatProp";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import { PropDockingSequencer } from "../../render/OrbLocomotion";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class PropInteractRoutine implements OrbActivityRoutine {
    private readonly docker = new PropDockingSequencer();
    private steps: readonly InteractionStep[] = [];
    private stepIndex = 0;
    private stepElapsedSec = 0;
    private activeProp: HabitatProp<ActivityChoreography> | undefined;
    private baseYaw = 0;
    private fallbackParticleTimer = 1.8;

    enter(ctx: RoutineContext): void {
        const rawSteps = ctx.snapshot.activity.interactionSteps;
        if (rawSteps && rawSteps.length > 0) {
            this.steps = rawSteps;
        } else if (ctx.snapshot.activity.targetPoiId) {
            this.steps = [{ poiId: ctx.snapshot.activity.targetPoiId, durationMs: 6000 }];
        } else {
            const fallback =
                ctx.layout.pickRandomProp(this.docker.currentSpot?.key) ??
                ctx.layout.pickSpot([], "ROAM", this.docker.currentSpot?.key);
            this.steps = [{ poiId: fallback.key, durationMs: 6000 }];
        }

        this.stepIndex = 0;
        this.beginCurrentStep(ctx);
    }

    isDockedAtProp(): boolean {
        return this.docker.isDocked;
    }

    update(ctx: RoutineContext): ActivityChoreography {
        const currentStep = this.steps[this.stepIndex];
        const spot = this.docker.currentSpot;
        if (!currentStep || !spot) {
            return { bounceY: 0, roll: 0, breathScale: 0, squash: 0, eyeOverride: null, particleToSpawn: null };
        }

        if (!this.docker.update(ctx)) {
            return { bounceY: 0, roll: 0, breathScale: 0, squash: 0, eyeOverride: "CURIOUS", particleToSpawn: null };
        }

        this.stepElapsedSec += ctx.dtSec;
        if (this.stepElapsedSec >= currentStep.durationMs / 1000 && this.stepIndex + 1 < this.steps.length) {
            this.stepIndex++;
            this.beginCurrentStep(ctx);
            return { bounceY: 0, roll: 0, breathScale: 0, squash: 0, eyeOverride: null, particleToSpawn: null };
        }

        const interactionView: PropInteractionView = {
            dtSec: ctx.dtSec,
            phase: ctx.phase,
            vitality: ctx.vitality,
            mode: currentStep.mode ?? "CASUAL",
            stepElapsedSec: this.stepElapsedSec,
            baseYaw: this.baseYaw,
            lookAt: (yaw: number, pitch: number) => ctx.navigator.lookAt(yaw, pitch),
        };

        if (this.activeProp?.updateInteraction) {
            ctx.navigator.lookAt(this.baseYaw, spot.useStance.pitch);
            return this.activeProp.updateInteraction(interactionView);
        }

        return this.defaultInteraction(ctx);
    }

    getActivePoiId(): string | undefined {
        return this.docker.currentSpot?.key;
    }

    private beginCurrentStep(ctx: RoutineContext): void {
        const step = this.steps[this.stepIndex];
        if (!step) return;

        const spot = ctx.layout.getByKey(step.poiId);
        this.activeProp = spot?.prop as HabitatProp<ActivityChoreography> | undefined;
        this.stepElapsedSec = 0;
        this.fallbackParticleTimer = 1.8;

        if (!spot) return;

        const isUrgent = step.mode === "URGENT";
        ctx.navigator.setHopStyle(isUrgent ? "STOMP" : "BOUNCE");
        this.baseYaw = spot.useStance.yaw;

        this.docker.start(ctx, spot, {
            approachSpeed: isUrgent ? 1.45 : 0.95,
            dockSpeed: 0.72,
            turnDurationSec: 0.22,
            onDocked: () => {
                this.stepElapsedSec = 0;
                this.fallbackParticleTimer = 1.8;
                this.activeProp?.enterInteraction?.({
                    dtSec: ctx.dtSec,
                    phase: ctx.phase,
                    vitality: ctx.vitality,
                    mode: step.mode ?? "CASUAL",
                    stepElapsedSec: 0,
                    baseYaw: this.baseYaw,
                    lookAt: (yaw, pitch) => ctx.navigator.lookAt(yaw, pitch),
                });
            },
        });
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
}
