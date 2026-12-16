import { InteractionStep } from "../../../../contracts/Activity";
import { HabitatProp, PropInteractionView } from "../../../../contracts/HabitatProp";
import { ActivityChoreography } from "../render/OrbActivityChoreographer";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import type { RoutineContext } from "./OrbActivityRoutine";

export class PropInteractRoutine extends BaseOrbRoutine {
    private steps: readonly InteractionStep[] = [];
    private stepIndex = 0;
    private stepElapsedSec = 0;
    private activeProp: HabitatProp<ActivityChoreography> | undefined;

    protected onEnter(ctx: RoutineContext): void {
        const rawSteps = ctx.snapshot.activity.interactionSteps;
        if (rawSteps && rawSteps.length > 0) {
            this.steps = rawSteps;
        } else if (ctx.snapshot.activity.targetPoiId) {
            this.steps = [{ poiId: ctx.snapshot.activity.targetPoiId, durationMs: 6000 }];
        } else {
            const fallback =
                ctx.layout.pickRandomProp(this.docker.currentSpot?.key) ??
                ctx.layout.pickSpot([], "ANY", this.docker.currentSpot?.key);
            this.steps = [{ poiId: fallback.key, durationMs: 6000 }];
        }

        this.stepIndex = 0;
        this.beginCurrentStep(ctx);
    }

    protected onTravelUpdate(ctx: RoutineContext): ActivityChoreography {
        ctx.navigator.clearLookTarget();
        return this.choreography({ eyeOverride: "CURIOUS" });
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        const currentStep = this.steps[this.stepIndex];
        const spot = this.docker.currentSpot;
        if (!currentStep || !spot) {
            return this.choreography();
        }

        this.stepElapsedSec += ctx.dtSec;
        if (this.stepElapsedSec >= currentStep.durationMs / 1000 && this.stepIndex + 1 < this.steps.length) {
            this.stepIndex++;
            this.beginCurrentStep(ctx);
            return this.choreography();
        }

        const baseYaw = this.aimAtProp(ctx);

        if (this.activeProp?.updateInteraction) {
            return this.activeProp.updateInteraction({
                dtSec: ctx.dtSec,
                phase: ctx.phase,
                vitality: ctx.vitality,
                mode: currentStep.mode ?? "CASUAL",
                stepElapsedSec: this.stepElapsedSec,
                baseYaw,
                lookAt: (yaw: number, pitch: number) => ctx.navigator.lookAt(yaw, pitch),
            });
        }

        return this.choreography({
            bounceY: Math.sin(ctx.phase * 2.8) * 2.5,
            roll: Math.sin(ctx.phase * 1.5) * 0.06,
            eyeOverride: "CURIOUS",
            particleToSpawn: this.tickParticle(ctx.dtSec, 2.0, "?", "#68e8ff"),
        });
    }

    private aimAtProp(ctx: RoutineContext): number {
        const prop = this.activeProp;
        if (!prop) return 0;

        if (prop.useYaw !== undefined) {
            ctx.navigator.lookAt(prop.useYaw, 0.06);
            return prop.useYaw;
        }

        const hab = ctx.snapshot.habitat;
        const from = { x: hab.gx, y: hab.gy, z: hab.gz };
        const target = prop.getLookTarget();
        ctx.navigator.lookAtWorld(from, target);

        const dx = target.x - from.x;
        const dy = target.y - from.y;
        return Math.max(-1.5, Math.min(1.5, Math.atan2(dx - dy, (dx + dy) * 0.5)));
    }

    private beginCurrentStep(ctx: RoutineContext): void {
        const step = this.steps[this.stepIndex];
        if (!step) return;

        const spot = ctx.layout.getByKey(step.poiId);
        this.activeProp = spot?.prop as HabitatProp<ActivityChoreography> | undefined;
        this.stepElapsedSec = 0;
        this.resetParticleTimer(1.8);

        if (!spot) return;

        const isUrgent = step.mode === "URGENT";
        this.dockAtSpot(ctx, spot, {
            hopStyle: isUrgent ? "STOMP" : null,
            approachSpeed: isUrgent ? 1.45 : 0.95,
            dockSpeed: 0.72,
            onDocked: () => {
                this.stepElapsedSec = 0;
                this.resetParticleTimer(1.8);
                const baseYaw = this.aimAtProp(ctx);
                const view: PropInteractionView = {
                    dtSec: ctx.dtSec,
                    phase: ctx.phase,
                    vitality: ctx.vitality,
                    mode: step.mode ?? "CASUAL",
                    stepElapsedSec: 0,
                    baseYaw,
                    lookAt: (yaw: number, pitch: number) => ctx.navigator.lookAt(yaw, pitch),
                };
                this.activeProp?.enterInteraction?.(view);
            },
        });
    }
}
