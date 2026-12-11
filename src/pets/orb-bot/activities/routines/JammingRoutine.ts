import type { ResolvedSpot } from "../../../../core/habitat/HabitatLayout";
import { ArcadeProp } from "../../../../props/ArcadeProp";
import { SpeakersProp } from "../../../../props/SpeakersProp";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class JammingRoutine implements OrbActivityRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private particleTimer = 0.8;
    private arrived = false;
    private travelElapsed = 0;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 0.8;
        this.arrived = false;
        this.travelElapsed = 0;
        ctx.navigator.setHopStyle("BOUNCE");
        ctx.habitat?.setDockProp(null);

        this.activeSpot = ctx.layout.pickSpot([SpeakersProp, ArcadeProp], "JAM", this.activeSpot?.key);
        ctx.habitat?.setTarget(this.activeSpot.useStance.position, 1.15);
        ctx.navigator.lookAt(this.activeSpot.useStance.yaw, 0.05);
    }

    isDockedAtProp(): boolean {
        return this.arrived;
    }

    update(ctx: RoutineContext): ActivityChoreography {
        if (!this.arrived) {
            this.travelElapsed += ctx.dtSec;
            if (ctx.isAtTarget(0.28) || this.travelElapsed > 2.4) {
                this.arrived = true;
            } else {
                return {
                    bounceY: 0,
                    roll: Math.sin(ctx.phase * 4.0) * 0.07,
                    breathScale: 0,
                    squash: 0,
                    eyeOverride: "HAPPY_POP",
                    particleToSpawn: null,
                };
            }
        }

        ctx.navigator.lookAt(
            Math.sin(ctx.phase * 3.6) * 0.35,
            -Math.abs(Math.sin(ctx.phase * 7.2)) * 0.18,
        );

        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 0.9 + Math.random() * 0.6;
            particleToSpawn = {
                symbol: Math.random() < 0.5 ? "♪" : "♫",
                color: "#52f7b8",
            };
        }

        const beat = Math.abs(Math.sin(ctx.phase * 7.2));
        return {
            bounceY: -beat * 14 * ctx.vitality,
            roll: Math.sin(ctx.phase * 3.6) * 0.14,
            breathScale: 0,
            squash: beat > 0.88 ? 0.35 : 0,
            eyeOverride: "LOVE_SQUINT",
            particleToSpawn,
        };
    }

    getActivePoiId(): string | undefined {
        return this.activeSpot?.key;
    }
}
