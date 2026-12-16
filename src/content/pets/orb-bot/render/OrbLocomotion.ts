import { Emotion } from "../../../../contracts/Emotion";
import type { ResolvedSpot } from "../../../../scene/HabitatLayout";
import type { RoutineContext } from "../routines/OrbActivityRoutine";

export interface ProjectedPoint {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}

export interface OrientationPose {
    readonly yaw: number;
    readonly pitch: number;
    readonly bankRoll: number;
    readonly hopOffsetY: number;
}

export type HopStyle = "NONE" | "BOUNCE" | "STOMP";

export class OrbLocomotion {
    private facingYaw = 0;
    private facingPitch = 0;
    private targetYaw = 0;
    private targetPitch = 0;
    private bankRoll = 0;
    private explicitLookActive = false;

    private rot: number[] = [
        1, 0, 0,
        0, 1, 0,
        0, 0, 1,
    ];

    private currentRadius = 20;
    private continuousRoll = false;
    private hopStyle: HopStyle = "NONE";
    private hopStyleOverride: HopStyle | null = null;
    private hopPhase = 0;

    private lastGameX = 0;
    private lastGameY = 0;

    setEffectiveRadius(radius: number): void {
        this.currentRadius = Math.max(12, radius);
    }

    setContinuousRoll(enabled: boolean, startX = 0, startY = 0): void {
        if (this.continuousRoll && !enabled) {
            this.rot = [
                1, 0, 0,
                0, 1, 0,
                0, 0, 1,
            ];
        } else if (!this.continuousRoll && enabled) {
            this.lastGameX = startX;
            this.lastGameY = startY;
        }
        this.continuousRoll = enabled;
    }

    /** Optional routine override; pass null to derive hop gait automatically from Emotion. */
    setHopStyle(style: HopStyle | null): void {
        this.hopStyleOverride = style;
    }

    /** Derives default gait style directly from the pet's current Emotion. */
    syncEmotionGait(emotion: Emotion): void {
        if (this.hopStyleOverride !== null) {
            this.hopStyle = this.hopStyleOverride;
            return;
        }
        if (emotion === Emotion.MAD) {
            this.hopStyle = "STOMP";
        } else if (emotion === Emotion.JOYFUL) {
            this.hopStyle = "BOUNCE";
        } else {
            this.hopStyle = "NONE";
        }
    }

    lookAt(yaw: number, pitch: number): void {
        this.targetYaw = yaw;
        this.targetPitch = pitch;
        this.explicitLookActive = true;
    }

    clearLookTarget(): void {
        this.explicitLookActive = false;
    }

    project(ux: number, uy: number, uz: number): ProjectedPoint {
        if (!this.continuousRoll) {
            return { x: ux, y: uy, z: uz };
        }
        const m = this.rot;
        return {
            x: m[0] * ux + m[1] * uy + m[2] * uz,
            y: m[3] * ux + m[4] * uy + m[5] * uz,
            z: m[6] * ux + m[7] * uy + m[8] * uz,
        };
    }

    /** Aims Orb Bot's visor toward a 3D world point (e.g. a prop's focal point or floor tap). */
    lookAtWorld(from: { x: number; y: number; z: number }, target: { x: number; y: number; z: number }): void {
        const dx = target.x - from.x;
        const dy = target.y - from.y;
        const dz = target.z - from.z;

        const screenDx = dx - dy;
        const screenDy = (dx + dy) * 0.5;
        const dist2D = Math.hypot(dx, dy);

        const yaw = Math.max(-1.5, Math.min(1.5, Math.atan2(screenDx, screenDy)));
        const pitch = Math.max(-0.48, Math.min(0.35, -Math.atan2(dz, Math.max(0.6, dist2D)) * 0.85));
        this.lookAt(yaw, pitch);
    }

    update(
        dtSec: number,
        vgx: number,
        vgy: number,
        gameBallPos?: { x: number; y: number },
    ): OrientationPose {
        const screenVx = vgx - vgy;
        const screenVy = (vgx + vgy) * 0.5;
        const speed2D = Math.hypot(vgx, vgy);

        if (!this.continuousRoll && !this.explicitLookActive && speed2D > 0.35) {
            this.targetYaw = Math.atan2(screenVx, screenVy);
            this.targetPitch = screenVy < -0.2 ? -0.08 : 0.04;
        }

        const gazeAlpha = 1 - Math.exp(-dtSec * 6.5);
        const deltaYaw = Math.atan2(
            Math.sin(this.targetYaw - this.facingYaw),
            Math.cos(this.targetYaw - this.facingYaw),
        );
        this.facingYaw += deltaYaw * gazeAlpha;
        this.facingPitch += (this.targetPitch - this.facingPitch) * gazeAlpha;

        const targetBank = this.continuousRoll
            ? 0
            : Math.max(-0.22, Math.min(0.22, screenVx * 0.08));
        this.bankRoll += (targetBank - this.bankRoll) * (1 - Math.exp(-dtSec * 8));

        let hopOffsetY = 0;
        if (!this.continuousRoll && speed2D > 0.25 && this.hopStyle !== "NONE") {
            const freq = this.hopStyle === "STOMP" ? 16 : 11;
            const amp = this.hopStyle === "STOMP" ? 14 : 9;
            this.hopPhase += dtSec * freq;
            hopOffsetY = -Math.abs(Math.sin(this.hopPhase)) * amp * Math.min(1, speed2D / 1.5);
        } else {
            this.hopPhase = 0;
        }

        if (this.continuousRoll && gameBallPos) {
            const dx = gameBallPos.x - this.lastGameX;
            const dy = gameBallPos.y - this.lastGameY;
            this.lastGameX = gameBallPos.x;
            this.lastGameY = gameBallPos.y;

            const rollFactor = 1.6 / this.currentRadius;
            const rx = dx * rollFactor;
            const ry = dy * rollFactor;
            const rollDist = Math.hypot(rx, ry);
            if (rollDist > 0.0001) {
                this.applyAxisAngle(-ry / rollDist, rx / rollDist, 0, rollDist);
            }
        }

        return {
            yaw: this.facingYaw,
            pitch: this.facingPitch,
            bankRoll: this.bankRoll,
            hopOffsetY,
        };
    }

    private applyAxisAngle(ux: number, uy: number, uz: number, angle: number): void {
        const c = Math.cos(angle);
        const s = Math.sin(angle);
        const t = 1 - c;

        const r00 = t * ux * ux + c;
        const r01 = t * ux * uy - s * uz;
        const r02 = t * ux * uz + s * uy;

        const r10 = t * ux * uy + s * uz;
        const r11 = t * uy * uy + c;
        const r12 = t * uy * uz - s * ux;

        const r20 = t * ux * uz - s * uy;
        const r21 = t * uy * uz + s * ux;
        const r22 = t * uz * uz + c;

        const m = this.rot;
        this.rot = [
            r00 * m[0] + r01 * m[3] + r02 * m[6],
            r00 * m[1] + r01 * m[4] + r02 * m[7],
            r00 * m[2] + r01 * m[5] + r02 * m[8],

            r10 * m[0] + r11 * m[3] + r12 * m[6],
            r10 * m[1] + r11 * m[4] + r12 * m[7],
            r10 * m[2] + r11 * m[5] + r12 * m[8],

            r20 * m[0] + r21 * m[3] + r22 * m[6],
            r20 * m[1] + r21 * m[4] + r22 * m[7],
            r20 * m[2] + r21 * m[5] + r22 * m[8],
        ];
    }
}

export type DockingStage = "ENTRY" | "DOCK" | "ACTIVE";

export interface DockingOptions {
    readonly approachSpeed?: number;
    readonly dockSpeed?: number;
    readonly onDocked?: () => void;
}

export class PropDockingSequencer {
    private spot: ResolvedSpot | null = null;
    private stage: DockingStage = "ENTRY";
    private options: DockingOptions = {};

    start(ctx: RoutineContext, spot: ResolvedSpot, options: DockingOptions = {}): void {
        this.spot = spot;
        this.options = options;

        const entry = spot.useStance.entryPos ?? spot.useStance.position;
        const hasDistinctEntry =
            Math.hypot(
                entry.x - spot.useStance.position.x,
                entry.y - spot.useStance.position.y,
            ) > 0.25;

        if (hasDistinctEntry) {
            this.stage = "ENTRY";
            ctx.habitat?.setTarget(entry, options.approachSpeed ?? 1.0);
        } else {
            this.stage = "DOCK";
            ctx.habitat?.setTarget(spot.useStance.position, options.approachSpeed ?? 1.0);
        }
    }

    get isDocked(): boolean {
        return this.stage === "ACTIVE";
    }

    get currentSpot(): ResolvedSpot | null {
        return this.spot;
    }

    update(ctx: RoutineContext): boolean {
        if (!this.spot) return false;
        if (this.stage === "ACTIVE") return true;

        if (this.stage === "ENTRY") {
            if (ctx.isAtTarget(0.32)) {
                this.stage = "DOCK";
                ctx.habitat?.setTarget(this.spot.useStance.position, this.options.dockSpeed ?? 0.85);
            }
            return false;
        }

        if (this.stage === "DOCK") {
            if (ctx.isAtTarget(0.24)) {
                this.stage = "ACTIVE";
                this.options.onDocked?.();
                return true;
            }
        }

        return false;
    }
}
