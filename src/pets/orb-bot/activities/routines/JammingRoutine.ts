import { ArcadeProp } from "../../../../props/ArcadeProp";
import { SpeakersProp } from "../../../../props/SpeakersProp";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import { PropDockingSequencer } from "../../render/OrbLocomotion";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class JammingRoutine implements OrbActivityRoutine {
    private readonly docker = new PropDockingSequencer();
    private particleTimer = 0.8;

    enter(ctx: RoutineContext): void {
        this.particleTimer = 0.8;
        ctx.navigator.setHopStyle("BOUNCE");
        const spot = ctx.layout.pickSpot([SpeakersProp, ArcadeProp], "JAM", this.docker.currentSpot?.key);
        this.docker.start(ctx, spot, { approachSpeed: 1.15 });
    }

    isDockedAtProp(): boolean {
        return this.docker.isDocked;
    }

    update(ctx: RoutineContext): ActivityChoreography {
        if (!this.docker.update(ctx)) {
            return {
                bounceY: 0,
                roll: Math.sin(ctx.phase * 4.0) * 0.07,
                breathScale: 0,
                squash: 0,
                eyeOverride: "HAPPY_POP",
                particleToSpawn: null,
            };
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
        return this.docker.currentSpot?.key;
    }
}
