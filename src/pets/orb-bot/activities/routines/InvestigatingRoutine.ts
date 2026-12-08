import { Emotion } from "../../../../core/contracts/Emotion";
import type { HabitatPoi } from "../../../../core/models/HabitatLayout";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbEmoteType } from "../../render/OrbPoseCatalog";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class InvestigatingRoutine implements OrbActivityRoutine {
    private activePoi: HabitatPoi | null = null;
    private waypointTimer = 0;
    private particleTimer = 1.2;

    enter(ctx: RoutineContext): void {
        const { isSingleSpot, moveStyle, moveSpeed, nextDwellSec } = this.resolvePacing(ctx);
        ctx.navigator.setHopStyle(moveStyle);
        this.waypointTimer = nextDwellSec;

        const requestedPoi = ctx.snapshot.activity.targetPoiId
            ? ctx.layout.getById(ctx.snapshot.activity.targetPoiId)
            : undefined;

        if (requestedPoi) {
            this.activePoi = requestedPoi;
            ctx.habitat?.setTarget(requestedPoi.position, moveSpeed);
            const look = requestedPoi.lookAt ?? {
                yaw: requestedPoi.position.x * 1.1,
                pitch: requestedPoi.position.y * 0.5,
            };
            ctx.navigator.lookAt(look.yaw, look.pitch);
        } else if (
            isSingleSpot &&
            ctx.snapshot.activity.focusX !== undefined &&
            ctx.snapshot.activity.focusY !== undefined
        ) {
            this.activePoi = null;
            const fx = ctx.snapshot.activity.focusX * 0.8;
            const fy = ctx.snapshot.activity.focusY * 0.75;
            ctx.habitat?.setTarget({ x: fx, y: fy, z: 0.68 }, moveSpeed);
            ctx.navigator.lookAt(fx * 0.85, fy * 0.45);
        } else {
            this.pickRandomPoi(ctx, moveSpeed, nextDwellSec);
        }
    }

    update(ctx: RoutineContext): ActivityChoreography {
        const { isSingleSpot, isBoredOrLow, isFrantic, moveStyle, moveSpeed, nextDwellSec } =
            this.resolvePacing(ctx);

        ctx.navigator.setHopStyle(moveStyle);
        this.waypointTimer -= ctx.dtSec;
        this.particleTimer -= ctx.dtSec;

        if (!isSingleSpot && this.waypointTimer <= 0) {
            this.pickRandomPoi(ctx, moveSpeed, nextDwellSec);
        }

        let bounceY = 0;
        let roll = 0;
        let eyeOverride: OrbEmoteType | null = null;

        if (isBoredOrLow) {
            bounceY = Math.sin(ctx.phase * 1.8) * 1.5;
            roll = Math.sin(ctx.phase * 1.1) * 0.05;
        } else if (isFrantic) {
            bounceY = Math.sin(ctx.phase * 6.5) * 4.5;
            roll = Math.sin(ctx.phase * 4.2) * 0.09;
            eyeOverride = "SURPRISED";
        } else {
            bounceY = Math.sin(ctx.phase * 3.4) * 2.8;
            roll = isSingleSpot ? Math.sin(ctx.phase * 1.6) * 0.08 : 0;
            eyeOverride = "CURIOUS";
        }

        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (!isBoredOrLow && this.particleTimer <= 0) {
            this.particleTimer = isFrantic ? 1.1 + Math.random() * 0.7 : 2.1 + Math.random() * 1.2;
            particleToSpawn = { symbol: "?", color: "#68e8ff" };
        }

        return {
            bounceY,
            roll,
            breathScale: 0,
            squash: 0,
            eyeOverride,
            particleToSpawn,
        };
    }

    getActivePoiId(): string | undefined {
        return this.activePoi?.id;
    }

    private pickRandomPoi(ctx: RoutineContext, moveSpeed: number, dwellSec: number): void {
        this.waypointTimer = dwellSec;
        this.activePoi = ctx.layout.pickRandom("INVESTIGATE", this.activePoi?.id);
        ctx.habitat?.setTarget(this.activePoi.position, moveSpeed);
        const look = this.activePoi.lookAt ?? {
            yaw: this.activePoi.position.x * 1.1,
            pitch: this.activePoi.position.y * 0.5,
        };
        ctx.navigator.lookAt(look.yaw, look.pitch);
    }

    private resolvePacing(ctx: RoutineContext) {
        const isSingleSpot = Boolean(ctx.snapshot.activity.singleSpot);
        const emotion = ctx.snapshot.emotion;
        const isBoredOrLow =
            emotion === Emotion.BORED ||
            emotion === Emotion.TIRED ||
            emotion === Emotion.PEACEFUL ||
            emotion === Emotion.DISAPPOINTED ||
            ctx.vitality < 0.55;
        const isFrantic =
            !isSingleSpot &&
            !isBoredOrLow &&
            (emotion === Emotion.JOYFUL || emotion === Emotion.MAD || ctx.vitality > 0.92);

        const moveStyle: "NONE" | "BOUNCE" = isBoredOrLow ? "NONE" : "BOUNCE";
        const moveSpeed = isSingleSpot ? 0.95 : isFrantic ? 1.4 : isBoredOrLow ? 0.45 : 0.85;
        const nextDwellSec = isSingleSpot
            ? 99
            : isFrantic
              ? 1.3 + Math.random() * 0.9
              : isBoredOrLow
                ? 4.2 + Math.random() * 2.6
                : 2.6 + Math.random() * 1.8;

        return { isSingleSpot, isBoredOrLow, isFrantic, moveStyle, moveSpeed, nextDwellSec };
    }
}
