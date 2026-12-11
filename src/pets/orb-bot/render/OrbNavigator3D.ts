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

export class OrbNavigator3D {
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
    private hopStyle: "NONE" | "BOUNCE" | "STOMP" = "NONE";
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

    setHopStyle(style: "NONE" | "BOUNCE" | "STOMP"): void {
        this.hopStyle = style;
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

    /**
     * Updates orientation from isometric grid velocities (vgx, vgy).
     * Screen lateral velocity = vgx - vgy; screen vertical depth velocity = (vgx + vgy) * 0.5.
     */
    update(
        dtSec: number,
        vgx: number,
        vgy: number,
        gameBallPos?: { x: number; y: number },
    ): OrientationPose {
        const screenVx = vgx - vgy;
        const screenVy = (vgx + vgy) * 0.5;
        const speed2D = Math.hypot(vgx, vgy);

        // Auto-orient toward movement direction only when no explicit lookAt target is active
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
