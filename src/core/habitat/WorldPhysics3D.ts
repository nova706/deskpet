import type { HabitatSnapshot } from "../contracts/EngineSnapshot";
import type { PropCollisionBox } from "../contracts/HabitatProp";
import type { IsoPoint } from "./IsoProjection";

export interface WorldBounds3D {
    readonly roomW: number;
    readonly roomD: number;
    readonly roomH: number;
    readonly frontPlaneSum: number;
    readonly petRadius: number;
    readonly defaultZoom: number;
}

export interface WorldPhysicsConfig {
    springStiffness?: number;
    damping?: number;
    wallRestitution?: number;
    wallMargin?: number;
}

export class WorldPhysics3D {
    public position: IsoPoint = { gx: 3.5, gy: 3.5, gz: 0.65 };
    public velocity: { vgx: number; vgy: number; vgz: number } = { vgx: 0, vgy: 0, vgz: 0 };
    public target: IsoPoint = { gx: 3.5, gy: 3.5, gz: 0.65 };

    private speedMultiplier = 1.0;
    private isFreeFalling = false;

    private obstacles: readonly PropCollisionBox[] = [];
    private exemptBox: PropCollisionBox | null = null;
    private exitingBox: PropCollisionBox | null = null;

    private lastForceMagnitude = 0;
    private wallSquishX = 0;
    private wallSquishY = 0;
    private floorSquish = 0;

    private readonly bounds: WorldBounds3D;
    private readonly config: Required<WorldPhysicsConfig>;

    constructor(bounds: WorldBounds3D, config: WorldPhysicsConfig = {}) {
        this.bounds = bounds;
        this.config = {
            springStiffness: config.springStiffness ?? 16.0,
            damping: config.damping ?? 4.8,
            wallRestitution: config.wallRestitution ?? 0.42,
            wallMargin: config.wallMargin ?? 0.65,
        };
    }

    public setObstacles(boxes: readonly PropCollisionBox[]): void {
        this.obstacles = boxes;
    }

    public setDockExemptBox(box: PropCollisionBox | null): void {
        if (box === null && this.exemptBox !== null) {
            this.exitingBox = this.exemptBox;
        } else if (box !== null) {
            this.exitingBox = null;
        }
        this.exemptBox = box;
    }

    public setTarget(target: Partial<IsoPoint>, speedMultiplier = 1.0): void {
        const m = this.config.wallMargin;
        let gx = target.gx !== undefined ? this.clamp(target.gx, m, this.bounds.roomW - m) : this.target.gx;
        let gy = target.gy !== undefined ? this.clamp(target.gy, m, this.bounds.roomD - m) : this.target.gy;
        const gz = target.gz !== undefined ? this.clamp(target.gz, 0, this.bounds.roomH - 0.5) : this.target.gz;

        const maxSum = this.bounds.frontPlaneSum - 0.55;
        if (gx + gy > maxSum) {
            const excess = (gx + gy - maxSum) * 0.5;
            gx = Math.max(m, gx - excess);
            gy = Math.max(m, gy - excess);
        }

        this.target = { gx, gy, gz };
        this.speedMultiplier = speedMultiplier;
        this.isFreeFalling = false;
    }

    public setFreeFloating(free: boolean): void {
        this.isFreeFalling = free;
    }

    public applyImpulse(impulse: { vgx: number; vgy: number; vgz: number }, forceMagnitude = 0): void {
        this.velocity.vgx += impulse.vgx;
        this.velocity.vgy += impulse.vgy;
        this.velocity.vgz += impulse.vgz;
        this.lastForceMagnitude = forceMagnitude;
    }

    public update(dtSec: number): HabitatSnapshot {
        const step = Math.min(dtSec, 0.05);

        if (!this.isFreeFalling) {
            const stiffness = this.config.springStiffness * this.speedMultiplier;
            this.velocity.vgx += (this.target.gx - this.position.gx) * stiffness * step;
            this.velocity.vgy += (this.target.gy - this.position.gy) * stiffness * step;
            this.velocity.vgz += (this.target.gz - this.position.gz) * stiffness * step;
        }

        const dampFactor = Math.exp(-this.config.damping * step);
        this.velocity.vgx *= dampFactor;
        this.velocity.vgy *= dampFactor;
        this.velocity.vgz *= dampFactor;

        this.position = {
            gx: this.position.gx + this.velocity.vgx * step,
            gy: this.position.gy + this.velocity.vgy * step,
            gz: this.position.gz + this.velocity.vgz * step,
        };

        this.resolvePropCollisions(step);
        this.resolveWallCollisions(step);

        const squashX = 1 - this.wallSquishX + this.wallSquishY * 0.5 + this.floorSquish;
        const squashY = 1 - this.wallSquishY + this.wallSquishX * 0.5 - this.floorSquish * 0.8;

        const speed = Math.hypot(this.velocity.vgx, this.velocity.vgy, this.velocity.vgz);
        const isBracing = this.lastForceMagnitude > 0.55 || speed > 3.5;

        return {
            gx: this.position.gx,
            gy: this.position.gy,
            gz: this.position.gz,
            vgx: this.velocity.vgx,
            vgy: this.velocity.vgy,
            vgz: this.velocity.vgz,
            cameraX: 0,
            cameraY: 0,
            zoom: this.bounds.defaultZoom,
            squashX,
            squashY,
            isBracing,
            joltIntensity: this.lastForceMagnitude,
        };
    }

    private resolvePropCollisions(step: number): void {
        const petR = this.bounds.petRadius;
        const { gx, gy, gz } = this.position;

        if (this.exitingBox && !this.overlapsBox(gx, gy, gz, petR, this.exitingBox)) {
            this.exitingBox = null;
        }

        for (const box of this.obstacles) {
            if (this.exemptBox && this.isSameBox(box, this.exemptBox)) continue;
            if (this.exitingBox && this.isSameBox(box, this.exitingBox)) continue;

            if (gz + petR < box.minGz || gz - petR > box.maxGz) continue;

            const closestX = this.clamp(gx, box.minGx, box.maxGx);
            const closestY = this.clamp(gy, box.minGy, box.maxGy);
            const dx = gx - closestX;
            const dy = gy - closestY;
            const dist = Math.hypot(dx, dy);

            if (dist < petR) {
                if (dist > 0.0001) {
                    const overlap = petR - dist;
                    const nx = dx / dist;
                    const ny = dy / dist;

                    this.velocity.vgx += nx * overlap * 85 * step;
                    this.velocity.vgy += ny * overlap * 85 * step;

                    const vn = this.velocity.vgx * nx + this.velocity.vgy * ny;
                    if (vn < 0) {
                        this.velocity.vgx -= nx * vn * 0.9;
                        this.velocity.vgy -= ny * vn * 0.9;
                    }
                } else {
                    const dLeft = Math.abs(gx - box.minGx);
                    const dRight = Math.abs(box.maxGx - gx);
                    const dBack = Math.abs(gy - box.minGy);
                    const dFront = Math.abs(box.maxGy - gy);
                    const minPen = Math.min(dLeft, dRight, dBack, dFront);
                    const push = 18 * step;

                    if (minPen === dRight) this.velocity.vgx += push;
                    else if (minPen === dLeft) this.velocity.vgx -= push;
                    else if (minPen === dFront) this.velocity.vgy += push;
                    else this.velocity.vgy -= push;
                }
            }
        }
    }

    private overlapsBox(gx: number, gy: number, gz: number, petR: number, box: PropCollisionBox): boolean {
        if (gz + petR < box.minGz || gz - petR > box.maxGz) return false;
        const closestX = this.clamp(gx, box.minGx, box.maxGx);
        const closestY = this.clamp(gy, box.minGy, box.maxGy);
        return Math.hypot(gx - closestX, gy - closestY) < petR + 0.06;
    }

    private isSameBox(a: PropCollisionBox, b: PropCollisionBox): boolean {
        return (
            Math.abs(a.minGx - b.minGx) < 0.01 &&
            Math.abs(a.maxGx - b.maxGx) < 0.01 &&
            Math.abs(a.minGy - b.minGy) < 0.01 &&
            Math.abs(a.maxGy - b.maxGy) < 0.01
        );
    }

    private resolveWallCollisions(step: number): void {
        const m = this.config.wallMargin;
        const maxGx = this.bounds.roomW - m;
        const maxGy = this.bounds.roomD - m;
        const maxGz = this.bounds.roomH - 0.4;
        const bounce = this.config.wallRestitution;
        const decay = Math.exp(-step * 14);

        this.wallSquishX *= decay;
        this.wallSquishY *= decay;
        this.floorSquish *= decay;

        let { gx, gy, gz } = this.position;

        const activeWallMargin = this.exemptBox || this.exitingBox ? 0.32 : m;

        if (gx < activeWallMargin) {
            this.wallSquishX = Math.min(0.2, Math.abs(this.velocity.vgx) * 0.05);
            gx = activeWallMargin;
            this.velocity.vgx = Math.abs(this.velocity.vgx) * bounce;
        } else if (gx > maxGx) {
            this.wallSquishX = Math.min(0.2, Math.abs(this.velocity.vgx) * 0.05);
            gx = maxGx;
            this.velocity.vgx = -Math.abs(this.velocity.vgx) * bounce;
        }

        if (gy < activeWallMargin) {
            this.wallSquishY = Math.min(0.2, Math.abs(this.velocity.vgy) * 0.05);
            gy = activeWallMargin;
            this.velocity.vgy = Math.abs(this.velocity.vgy) * bounce;
        } else if (gy > maxGy) {
            this.wallSquishY = Math.min(0.2, Math.abs(this.velocity.vgy) * 0.05);
            gy = maxGy;
            this.velocity.vgy = -Math.abs(this.velocity.vgy) * bounce;
        }

        const maxSum = this.bounds.frontPlaneSum - 0.45;

        if (gx + gy > maxSum) {
            const excess = (gx + gy - maxSum) * 0.5;
            gx -= excess;
            gy -= excess;
            this.velocity.vgx = -Math.abs(this.velocity.vgx) * bounce;
            this.velocity.vgy = -Math.abs(this.velocity.vgy) * bounce;
        }

        if (gz < 0) {
            this.floorSquish = Math.min(0.22, Math.abs(this.velocity.vgz) * 0.06);
            gz = 0;
            this.velocity.vgz = Math.abs(this.velocity.vgz) * bounce;
        } else if (gz > maxGz) {
            gz = maxGz;
            this.velocity.vgz = -Math.abs(this.velocity.vgz) * bounce;
        }

        this.position = { gx, gy, gz };
    }

    private clamp(val: number, min: number, max: number): number {
        return Math.max(min, Math.min(max, val));
    }
}
