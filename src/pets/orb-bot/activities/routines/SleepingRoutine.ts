import type { ResolvedSpot } from "../../../../core/habitat/HabitatLayout";
import { BedProp } from "../../../../props/BedProp";
import { ChargerProp } from "../../../../props/ChargerProp";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

type SleepDockStage = "APPROACH" | "TURN_OUT" | "BACK_IN" | "ASLEEP";

export class SleepingRoutine implements OrbActivityRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private particleTimer = 1.0;
    private stage: SleepDockStage = "APPROACH";
    private stageElapsed = 0;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 1.0;
        this.stage = "APPROACH";
        this.stageElapsed = 0;
        ctx.navigator.setHopStyle("NONE");
        ctx.habitat?.setDockProp(null);

        this.activeSpot = ctx.layout.pickSpot([BedProp, ChargerProp], "SLEEP", this.activeSpot?.key);

        if (this.activeSpot.useStance.backIn) {
            // Stage 1: Approach inspect point in front of the sleep port facing inward
            ctx.habitat?.setTarget(this.activeSpot.inspectStance.position, 0.65);
            ctx.navigator.lookAt(this.activeSpot.inspectStance.yaw, 0.12);
        } else {
            ctx.habitat?.setDockProp(this.activeSpot.prop ?? null);
            ctx.habitat?.setTarget(this.activeSpot.useStance.position, 0.55);
            ctx.navigator.lookAt(this.activeSpot.useStance.yaw, 0.22);
        }
    }

    isDockedAtProp(): boolean {
        return this.stage === "ASLEEP";
    }

    update(ctx: RoutineContext): ActivityChoreography {
        this.stageElapsed += ctx.dtSec;

        if (this.stage === "APPROACH") {
            const targetThresh = this.activeSpot?.useStance.backIn ? 0.25 : 0.22;
            if (ctx.isAtTarget(targetThresh) || this.stageElapsed > 3.0) {
                if (this.activeSpot?.useStance.backIn) {
                    // Stage 2: Turn around in front of the port so orb faces outward
                    this.stage = "TURN_OUT";
                    this.stageElapsed = 0;
                    ctx.navigator.lookAt(this.activeSpot.useStance.yaw, 0.05);
                } else {
                    this.stage = "ASLEEP";
                }
            }
            return {
                bounceY: 0,
                roll: Math.sin(ctx.phase * 1.5) * 0.03,
                breathScale: 0,
                squash: 0,
                eyeOverride: "GROGGY_WAKE",
                particleToSpawn: null,
            };
        }

        if (this.stage === "TURN_OUT") {
            if (this.stageElapsed >= 0.45 && this.activeSpot) {
                // Stage 3: Back smoothly into the recessed wall port
                this.stage = "BACK_IN";
                this.stageElapsed = 0;
                ctx.habitat?.setDockProp(this.activeSpot.prop ?? null);
                ctx.habitat?.setTarget(this.activeSpot.useStance.position, 0.48);
                ctx.navigator.lookAt(this.activeSpot.useStance.yaw, 0.15);
            }
            return {
                bounceY: 0,
                roll: 0,
                breathScale: 0,
                squash: 0,
                eyeOverride: "GROGGY_WAKE",
                particleToSpawn: null,
            };
        }

        if (this.stage === "BACK_IN") {
            if (ctx.isAtTarget(0.16) || this.stageElapsed > 1.8) {
                this.stage = "ASLEEP";
            }
            return {
                bounceY: 0,
                roll: 0,
                breathScale: 0,
                squash: 0,
                eyeOverride: "GROGGY_WAKE",
                particleToSpawn: null,
            };
        }

        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.5 + Math.random() * 0.9;
            particleToSpawn = { symbol: "z", color: "#7b68ee" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.0) * 1.6,
            roll: Math.sin(ctx.phase * 1.3) * 0.03,
            breathScale: Math.sin(ctx.phase * 2.0) * 0.025,
            squash: 0,
            eyeOverride: "SLEEPING",
            particleToSpawn,
        };
    }

    getActivePoiId(): string | undefined {
        return this.activeSpot?.key;
    }
}
