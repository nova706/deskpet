import { Emotion } from "../../../../contracts/Emotion";
import { CameraInputMapper } from "../../../../scene/CameraInputMapper";
import type { ResolvedSpot } from "../../../../scene/HabitatLayout";
import type { ActivityChoreography } from "../render/OrbActivityChoreographer";
import type { OrbEmoteType } from "../render/OrbPoseCatalog";
import type { RoutineContext } from "./OrbActivityRoutine";
import { BaseOrbRoutine } from "./BaseOrbRoutine";
import { Vec3 } from "../../../../contracts/Grid3D";
import { HopStyle } from "../render/OrbLocomotion";

export class InvestigatingRoutine extends BaseOrbRoutine {
    private readonly inputMapper = new CameraInputMapper();
    private activeSpot: ResolvedSpot | null = null;
    private floorInspectPoint: Vec3 | null = null;
    private waypointTimer = 0;

    protected onEnter(ctx: RoutineContext): void {
        const { isSingleSpot, moveSpeed, nextDwellSec } = this.resolvePacing(ctx);
        this.waypointTimer = nextDwellSec;
        this.resetParticleTimer(1.2);
        this.floorInspectPoint = null;
        ctx.navigator.clearLookTarget();

        const requestedPoi = ctx.snapshot.activity.targetPoiId
            ? ctx.layout.getByKey(ctx.snapshot.activity.targetPoiId)
            : undefined;

        if (requestedPoi) {
            this.activeSpot = requestedPoi;
            this.moveToPoint(ctx, requestedPoi.inspectStance.position, {
                speed: moveSpeed,
                threshold: 0.26,
            });
        } else if (
            isSingleSpot &&
            ctx.snapshot.activity.focusX !== undefined &&
            ctx.snapshot.activity.focusY !== undefined
        ) {
            this.activeSpot = null;
            const hab = ctx.snapshot.habitat;
            const floorTarget = this.inputMapper.mapScreenTapToFloor(
                ctx.snapshot.activity.focusX,
                ctx.snapshot.activity.focusY,
                ctx.snapshot.triggerPayload?.cameraX ?? hab.cameraX,
                ctx.snapshot.triggerPayload?.cameraY ?? hab.cameraY,
                ctx.snapshot.triggerPayload?.zoom ?? hab.zoom,
            );
            this.floorInspectPoint = floorTarget;

            this.moveToPoint(
                ctx,
                {
                    x: Math.max(0.85, floorTarget.x - 0.35),
                    y: Math.max(0.85, floorTarget.y - 0.35),
                    z: 0.65,
                },
                { speed: moveSpeed, threshold: 0.26 },
            );
        } else {
            this.pickRandomPoi(ctx, moveSpeed, nextDwellSec);
        }
    }

    protected onArrived(ctx: RoutineContext): void {
        this.applyInspectLookAt(ctx);
    }

    protected onTravelUpdate(ctx: RoutineContext): ActivityChoreography {
        ctx.navigator.clearLookTarget();
        return this.buildMotion(ctx, false);
    }

    protected onActiveUpdate(ctx: RoutineContext): ActivityChoreography {
        const { isSingleSpot, moveSpeed, nextDwellSec } = this.resolvePacing(ctx);
        this.waypointTimer -= ctx.dtSec;

        if (!isSingleSpot && this.waypointTimer <= 0) {
            this.pickRandomPoi(ctx, moveSpeed, nextDwellSec);
            return this.buildMotion(ctx, false);
        }

        this.applyInspectLookAt(ctx);
        return this.buildMotion(ctx, true);
    }

    getActivePoiId(): string | undefined {
        return this.activeSpot?.key;
    }

    private buildMotion(ctx: RoutineContext, isInspecting: boolean): ActivityChoreography {
        const { isSingleSpot, isBoredOrLow, isFrantic, moveStyle } = this.resolvePacing(ctx);
        ctx.navigator.setHopStyle(moveStyle);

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
            roll = isInspecting && isSingleSpot ? Math.sin(ctx.phase * 1.6) * 0.08 : 0;
            eyeOverride = "CURIOUS";
        }

        const particleToSpawn = isBoredOrLow
            ? null
            : this.tickParticle(
                  ctx.dtSec,
                  () => (isFrantic ? 1.1 + Math.random() * 0.7 : 2.1 + Math.random() * 1.2),
                  "?",
                  "#68e8ff",
              );

        return this.choreography({ bounceY, roll, eyeOverride, particleToSpawn });
    }

    private applyInspectLookAt(ctx: RoutineContext): void {
        const hab = ctx.snapshot.habitat;
        const from = { x: hab.gx, y: hab.gy, z: hab.gz };

        if (this.activeSpot?.prop) {
            const target = this.activeSpot.prop.getLookTarget();
            const scan = Math.sin(ctx.phase * 1.4) * 0.25;
            ctx.navigator.lookAtWorld(from, {
                x: target.x + scan,
                y: target.y - scan,
                z: target.z,
            });
            return;
        }

        if (this.floorInspectPoint) {
            const scan = Math.sin(ctx.phase * 1.6) * 0.22;
            ctx.navigator.lookAtWorld(from, {
                x: this.floorInspectPoint.x + scan,
                y: this.floorInspectPoint.y - scan,
                z: 0,
            });
        }
    }

    private pickRandomPoi(ctx: RoutineContext, moveSpeed: number, dwellSec: number): void {
        this.waypointTimer = dwellSec;
        this.floorInspectPoint = null;
        ctx.navigator.clearLookTarget();

        this.activeSpot =
            ctx.layout.pickRandomProp(this.activeSpot?.key) ??
            ctx.layout.pickSpot([], "ANY", this.activeSpot?.key);

        this.moveToPoint(ctx, this.activeSpot.inspectStance.position, {
            speed: moveSpeed,
            threshold: 0.26,
        });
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

        const moveStyle: HopStyle | null = isFrantic ? "BOUNCE" : null;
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
