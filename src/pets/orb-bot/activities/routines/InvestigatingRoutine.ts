import { Emotion } from "../../../../core/contracts/Emotion";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../../../core/contracts/HardwareHAL";
import type { ResolvedSpot } from "../../../../core/habitat/HabitatLayout";
import { screenTapToFloorPoint, type IsoPoint } from "../../../../core/habitat/IsoProjection";
import type { ActivityChoreography } from "../../render/OrbActivityChoreographer";
import type { OrbEmoteType } from "../../render/OrbPoseCatalog";
import type { OrbActivityRoutine, RoutineContext } from "./OrbActivityRoutine";

export class InvestigatingRoutine implements OrbActivityRoutine {
    private activeSpot: ResolvedSpot | null = null;
    private floorInspectPoint: IsoPoint | null = null;
    private waypointTimer = 0;
    private particleTimer = 1.2;
    private arrived = false;
    private travelElapsed = 0;

    enter(ctx: RoutineContext): void {
        ctx.habitat?.setDockProp(null);
        ctx.navigator.clearLookTarget();

        const { isSingleSpot, moveStyle, moveSpeed, nextDwellSec } = this.resolvePacing(ctx);
        ctx.navigator.setHopStyle(moveStyle);
        this.waypointTimer = nextDwellSec;
        this.arrived = false;
        this.travelElapsed = 0;
        this.floorInspectPoint = null;

        const requestedPoi = ctx.snapshot.activity.targetPoiId
            ? ctx.layout.getByKey(ctx.snapshot.activity.targetPoiId)
            : undefined;

        if (requestedPoi) {
            this.activeSpot = requestedPoi;
            ctx.habitat?.setTarget(requestedPoi.inspectStance.position, moveSpeed);
        } else if (
            isSingleSpot &&
            ctx.snapshot.activity.focusX !== undefined &&
            ctx.snapshot.activity.focusY !== undefined
        ) {
            this.activeSpot = null;
            const hab = ctx.snapshot.habitat;
            const floorTarget = screenTapToFloorPoint(
                ctx.snapshot.activity.focusX,
                ctx.snapshot.activity.focusY,
                DISPLAY_WIDTH,
                DISPLAY_HEIGHT,
                ctx.snapshot.triggerPayload?.cameraX ?? hab.cameraX,
                ctx.snapshot.triggerPayload?.cameraY ?? hab.cameraY,
                0.85,
                ctx.snapshot.triggerPayload?.zoom ?? hab.zoom,
            );
            this.floorInspectPoint = floorTarget;

            // Hover slightly offset from the tapped floor point so the bot can look down at it
            const hoverGx = Math.max(0.85, floorTarget.gx - 0.35);
            const hoverGy = Math.max(0.85, floorTarget.gy - 0.35);
            ctx.habitat?.setTarget({ gx: hoverGx, gy: hoverGy, gz: 0.65 }, moveSpeed);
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

        // Turn toward travel direction while flying; lock onto prop or floor point upon arrival
        if (!this.arrived) {
            this.travelElapsed += ctx.dtSec;
            if (ctx.isAtTarget(0.26) || this.travelElapsed > 2.2) {
                this.arrived = true;
                this.applyInspectLookAt(ctx);
            } else {
                ctx.navigator.clearLookTarget();
            }
        } else {
            this.applyInspectLookAt(ctx);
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
        return this.activeSpot?.key;
    }

    private applyInspectLookAt(ctx: RoutineContext): void {
        if (this.activeSpot) {
            const scan = Math.sin(ctx.phase * 1.4) * 0.14;
            ctx.navigator.lookAt(
                this.activeSpot.inspectStance.yaw + scan,
                this.activeSpot.inspectStance.pitch,
            );
            return;
        }

        if (this.floorInspectPoint) {
            const hab = ctx.snapshot.habitat;
            const dgx = this.floorInspectPoint.gx - hab.gx;
            const dgy = this.floorInspectPoint.gy - hab.gy;
            const screenDx = dgx - dgy;
            const screenDy = (dgx + dgy) * 0.5;
            const yaw = Math.max(-1.25, Math.min(1.25, Math.atan2(screenDx, Math.max(0.15, screenDy)) * 0.75));
            const scan = Math.sin(ctx.phase * 1.6) * 0.12;
            ctx.navigator.lookAt(yaw + scan, 0.34);
        }
    }

    private pickRandomPoi(ctx: RoutineContext, moveSpeed: number, dwellSec: number): void {
        this.waypointTimer = dwellSec;
        this.arrived = false;
        this.travelElapsed = 0;
        this.floorInspectPoint = null;
        ctx.navigator.clearLookTarget();

        this.activeSpot =
            ctx.layout.pickRandomProp(this.activeSpot?.key) ??
            ctx.layout.pickSpot([], "ROAM", this.activeSpot?.key);
        ctx.habitat?.setTarget(this.activeSpot.inspectStance.position, moveSpeed);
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
