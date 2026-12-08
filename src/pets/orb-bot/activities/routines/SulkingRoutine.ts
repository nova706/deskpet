import type { HabitatPoi } from "../../../../core/models/HabitatLayout";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class SulkingRoutine implements OrbActivityRoutine {
    private activePoi: HabitatPoi | null = null;
    private sulkSide = 1;

    enter(ctx: RoutineContext): void {
        ctx.navigator.setHopStyle("NONE");
        this.activePoi = ctx.layout.pickRandom("SULK", this.activePoi?.id);
        this.sulkSide = this.activePoi.position.x < 0 ? -1 : 1;
        ctx.habitat?.setTarget(this.activePoi.position, 0.5);
        const look = this.activePoi.lookAt ?? { yaw: this.sulkSide * 1.25, pitch: 0.35 };
        ctx.navigator.lookAt(look.yaw, look.pitch);
    }

    update(ctx: RoutineContext): ActivityChoreography {
        return {
            bounceY: 0,
            roll: this.sulkSide * 0.08 + Math.sin(ctx.phase * 1.1) * 0.02,
            breathScale: 0,
            squash: 0,
            eyeOverride: null,
            particleToSpawn: null,
        };
    }

    getActivePoiId(): string | undefined {
        return this.activePoi?.id;
    }
}
