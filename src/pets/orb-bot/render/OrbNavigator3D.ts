export type MoveStyle = "GLIDE" | "BOUNCE" | "STOMP" | "SLINK" | "DIRECT";

export interface ProjectedPoint {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}

export interface SpatialPose {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly depthScale: number;
    readonly yaw: number;
    readonly pitch: number;
    readonly bankRoll: number;
    readonly hopOffsetY: number;
}

export class OrbNavigator3D {
    private posX = 0;
    private posY = 0;
    private posZ = 0;

    private targetX = 0;
    private targetY = 0;
    private targetZ = 0;

    private facingYaw = 0;
    private facingPitch = 0;
    private targetYaw = 0;
    private targetPitch = 0;
    private bankRoll = 0;

    // Used strictly for continuous marble rolling in mini-games
    private rot: number[] = [
        1, 0, 0,
        0, 1, 0,
        0, 0, 1,
    ];

    private currentRadius = 20;
    private continuousRoll = false;
    private style: MoveStyle = "GLIDE";
    private moveRate = 3.5;
    private hopPhase = 0;

    setEffectiveRadius(radius: number): void {
        this.currentRadius = Math.max(12, radius);
    }

    setContinuousRoll(enabled: boolean): void {
        if (this.continuousRoll && !enabled) {
            this.rot = [
                1, 0, 0,
                0, 1, 0,
                0, 0, 1,
            ];
        }
        this.continuousRoll = enabled;
    }

    moveTo(x: number, y: number, z: number, style: MoveStyle = "GLIDE", moveRate = 3.2): void {
        this.targetX = x;
        this.targetY = y;
        this.targetZ = Math.max(-0.85, Math.min(0.5, z));
        this.style = style;
        this.moveRate = moveRate;
    }

    returnHome(fast = false): void {
        this.targetX = 0;
        this.targetY = 0;
        this.targetZ = 0;
        this.targetYaw = 0;
        this.targetPitch = 0;
        this.style = fast ? "BOUNCE" : "GLIDE";
        this.moveRate = fast ? 5.5 : 3.2;
    }

    lookAt(yaw: number, pitch: number): void {
        this.targetYaw = yaw;
        this.targetPitch = pitch;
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

    update(dtSec: number): SpatialPose {
        const prevX = this.posX;
        const prevY = this.posY;

        const effectiveRate =
            this.style === "STOMP" ? 7.5 : this.style === "SLINK" ? 2.0 : this.moveRate;
        const alpha = 1 - Math.exp(-dtSec * effectiveRate);

        this.posX += (this.targetX - this.posX) * alpha;
        this.posY += (this.targetY - this.posY) * alpha;
        this.posZ += (this.targetZ - this.posZ) * alpha;

        const gazeAlpha = 1 - Math.exp(-dtSec * 6.0);
        this.facingYaw += (this.targetYaw - this.facingYaw) * gazeAlpha;
        this.facingPitch += (this.targetPitch - this.facingPitch) * gazeAlpha;

        const dx = this.posX - prevX;
        const dy = this.posY - prevY;
        const vx = dtSec > 0 ? dx / dtSec : 0;
        const distToTarget = Math.hypot(
            this.targetX - this.posX,
            this.targetY - this.posY,
            (this.targetZ - this.posZ) * 140,
        );

        // Subtle velocity-coupled bank/lean when hovering across the screen
        const targetBank = this.continuousRoll
            ? 0
            : Math.max(-0.22, Math.min(0.22, vx * (this.style === "SLINK" ? -0.0004 : 0.0005)));
        this.bankRoll += (targetBank - this.bankRoll) * (1 - Math.exp(-dtSec * 8));

        // Hop overlay for BOUNCE and STOMP styles
        let hopOffsetY = 0;
        if (!this.continuousRoll && distToTarget > 6 && (this.style === "BOUNCE" || this.style === "STOMP")) {
            const freq = this.style === "STOMP" ? 16 : 11;
            const amp = this.style === "STOMP" ? 15 : 10;
            this.hopPhase += dtSec * freq;
            hopOffsetY = -Math.abs(Math.sin(this.hopPhase)) * amp * Math.min(1, distToTarget / 35);
        } else {
            this.hopPhase = 0;
        }

        // 3D sphere rolling strictly during mini-game marble mode
        if (this.continuousRoll) {
            const rollFactor = 1.6 / this.currentRadius;
            const rx = dx * rollFactor;
            const ry = dy * rollFactor;
            const rollDist = Math.hypot(rx, ry);
            if (rollDist > 0.0001) {
                this.applyAxisAngle(-ry / rollDist, rx / rollDist, 0, rollDist);
            }
        }

        return {
            x: this.posX,
            y: this.posY,
            z: this.posZ,
            depthScale: Math.max(0.32, 1 + this.posZ * 0.72),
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
