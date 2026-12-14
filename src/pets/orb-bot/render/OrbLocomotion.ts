import { Emotion } from "../../../core/contracts/Emotion";
import type { ResolvedSpot } from "../../../core/habitat/HabitatLayout";
import type { RoutineContext } from "../activities/routines/OrbActivityRoutine";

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
        } else if (
            emotion === Emotion.TIRED ||
            emotion === Emotion.BORED ||
            emotion === Emotion.PEACEFUL ||
            emotion === Emotion.DESPAIR ||
            emotion === Emotion.DISAPPOINTED
        ) {
            this.hopStyle = "NONE";
        } else {
            this.hopStyle = "BOUNCE";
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
            const moveAngle = Math.atan2(screenVx, screenVy);
            this.targetYaw = Math.max(-1.25, Math.min(1.25, moveAngle * 0.65));
        }

        const gazeAlpha = 1 - Math.exp(-dtSec * 6.5);
        this.facingYaw += (this.targetYaw - this.facingYaw) * gazeAlpha;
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

export type DockingStage = "APPROACH" | "TURN_OUT" | "DOCK" | "ACTIVE";

export interface DockingOptions {
    readonly approachSpeed?: number;
    readonly dockSpeed?: number;
    readonly turnDurationSec?: number;
    readonly onDocked?: () => void;
}

/**
 * Reusable 3-stage APPROACH -> TURN_OUT -> DOCK -> ACTIVE sequencer for Orb Bot props.
 */
export class PropDockingSequencer {
    private spot: ResolvedSpot | null = null;
    private stage: DockingStage = "APPROACH";
    private stageElapsedSec = 0;
    private options: DockingOptions = {};

    start(ctx: RoutineContext, spot: ResolvedSpot, options: DockingOptions = {}): void {
        this.spot = spot;
        this.stage = "APPROACH";
        this.stageElapsedSec = 0;
        this.options = options;

        const speed = options.approachSpeed ?? 0.95;
        if (spot.useStance.backIn) {
            ctx.habitat?.setDockProp(null);
            ctx.habitat?.setTarget(spot.inspectStance.position, speed);
            ctx.navigator.lookAt(spot.inspectStance.yaw, spot.inspectStance.pitch);
        } else {
            ctx.habitat?.setDockProp(spot.prop ?? null);
            ctx.habitat?.setTarget(spot.useStance.position, speed);
            ctx.navigator.lookAt(spot.useStance.yaw, spot.useStance.pitch);
        }
    }

    get isDocked(): boolean {
        return this.stage === "ACTIVE";
    }

    get currentSpot(): ResolvedSpot | null {
        return this.spot;
    }

    /** Advances docking state; returns true once the pet has reached ACTIVE docked state. */
    update(ctx: RoutineContext): boolean {
        if (!this.spot) return false;
        if (this.stage === "ACTIVE") return true;

        this.stageElapsedSec += ctx.dtSec;

        if (this.stage === "APPROACH") {
            const thresh = this.spot.useStance.backIn ? 0.25 : 0.22;
            if (ctx.isAtTarget(thresh) || this.stageElapsedSec > 2.6) {
                if (this.spot.useStance.backIn) {
                    this.stage = "TURN_OUT";
                    this.stageElapsedSec = 0;
                    ctx.navigator.lookAt(this.spot.useStance.yaw, this.spot.useStance.pitch);
                } else {
                    this.finishDocking();
                }
            }
            return this.isDocked;
        }

        if (this.stage === "TURN_OUT") {
            if (this.stageElapsedSec >= (this.options.turnDurationSec ?? 0.28)) {
                this.stage = "DOCK";
                this.stageElapsedSec = 0;
                ctx.habitat?.setDockProp(this.spot.prop ?? null);
                ctx.habitat?.setTarget(this.spot.useStance.position, this.options.dockSpeed ?? 0.65);
            }
            return false;
        }

        if (this.stage === "DOCK") {
            if (ctx.isAtTarget(0.16) || this.stageElapsedSec > 1.8) {
                this.finishDocking();
            }
        }

        return this.isDocked;
    }

    private finishDocking(): void {
        this.stage = "ACTIVE";
        this.stageElapsedSec = 0;
        this.options.onDocked?.();
    }
}
