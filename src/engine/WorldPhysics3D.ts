import type { HabitatSnapshot } from "../contracts/EngineSnapshot";
import type { Vec3 } from "../contracts/Grid3D";
import { GRID_DIM, GRID_FRONT_GLASS_SUM, HabitatGrid } from "./HabitatGrid";

export class WorldPhysics3D {
    public position: Vec3 = { x: 5.5, y: 5.5, z: 1.5 };
    public velocity: Vec3 = { x: 0, y: 0, z: 0 };
    public target: Vec3 = { x: 5.5, y: 5.5, z: 1.5 };

    private waypoints: Vec3[] = [];
    private speedMultiplier = 1.0;
    private isFreeFalling = false;
    private lastForceMagnitude = 0;

    private wallSquishX = 0;
    private wallSquishY = 0;
    private floorSquish = 0;

    constructor(private readonly grid: HabitatGrid = new HabitatGrid()) {
        const start = this.grid.pickWalkableCell("ANY");
        this.position = start;
        this.target = start;
    }

    public getGrid(): HabitatGrid {
        return this.grid;
    }

    public snapToTarget(): void {
        this.position = { ...this.target };
        this.velocity = { x: 0, y: 0, z: 0 };
        this.waypoints = [];
    }

    public setTarget(target: Partial<Vec3>, speedMultiplier = 1.0): void {
        const m = 0.65;
        let x = target.x !== undefined ? this.clamp(target.x, m, GRID_DIM - m) : this.target.x;
        let y = target.y !== undefined ? this.clamp(target.y, m, GRID_DIM - m) : this.target.y;
        const z = target.z !== undefined ? this.clamp(target.z, 0, GRID_DIM - 1.2) : this.target.z;

        const maxSum = GRID_FRONT_GLASS_SUM - 0.8;
        if (x + y > maxSum) {
            const excess = (x + y - maxSum) * 0.5;
            x = Math.max(m, x - excess);
            y = Math.max(m, y - excess);
        }

        this.target = { x, y, z };
        this.waypoints = this.grid.findPath(this.position, this.target);
        this.speedMultiplier = speedMultiplier;
        this.isFreeFalling = false;
    }

    public isAtTarget(threshold = 0.25): boolean {
        return (
            Math.hypot(
                this.target.x - this.position.x,
                this.target.y - this.position.y,
                this.target.z - this.position.z,
            ) <= threshold
        );
    }

    public setFreeFloating(free: boolean): void {
        this.isFreeFalling = free;
    }

    public applyImpulse(impulse: Vec3, forceMagnitude = 0): void {
        this.velocity = {
            x: this.velocity.x + impulse.x,
            y: this.velocity.y + impulse.y,
            z: this.velocity.z + impulse.z,
        };
        this.lastForceMagnitude = forceMagnitude;
    }

    public update(dtSec: number): HabitatSnapshot {
        const step = Math.min(dtSec, 0.05);

        // Advance through intermediate BFS waypoints
        while (this.waypoints.length > 1) {
            const next = this.waypoints[0];
            if (Math.hypot(next.x - this.position.x, next.y - this.position.y) < 0.55) {
                this.waypoints.shift();
            } else {
                break;
            }
        }
        const activeGoal = this.waypoints[0] ?? this.target;

        let vx = this.velocity.x;
        let vy = this.velocity.y;
        let vz = this.velocity.z;

        if (!this.isFreeFalling) {
            const stiffness = 16.0 * this.speedMultiplier;
            vx += (activeGoal.x - this.position.x) * stiffness * step;
            vy += (activeGoal.y - this.position.y) * stiffness * step;
            vz += (activeGoal.z - this.position.z) * stiffness * step;
        }

        const damp = Math.exp(-4.8 * step);
        vx *= damp;
        vy *= damp;
        vz *= damp;

        let x = this.position.x + vx * step;
        let y = this.position.y + vy * step;
        let z = this.position.z + vz * step;

        // Boundary bounce + squash
        const decay = Math.exp(-step * 14);
        this.wallSquishX *= decay;
        this.wallSquishY *= decay;
        this.floorSquish *= decay;

        const m = 0.55;
        const bounce = 0.42;

        if (x < m) {
            this.wallSquishX = Math.min(0.2, Math.abs(vx) * 0.04);
            x = m;
            vx = Math.abs(vx) * bounce;
        } else if (x > GRID_DIM - m) {
            this.wallSquishX = Math.min(0.2, Math.abs(vx) * 0.04);
            x = GRID_DIM - m;
            vx = -Math.abs(vx) * bounce;
        }

        if (y < m) {
            this.wallSquishY = Math.min(0.2, Math.abs(vy) * 0.04);
            y = m;
            vy = Math.abs(vy) * bounce;
        } else if (y > GRID_DIM - m) {
            this.wallSquishY = Math.min(0.2, Math.abs(vy) * 0.04);
            y = GRID_DIM - m;
            vy = -Math.abs(vy) * bounce;
        }

        const maxSum = GRID_FRONT_GLASS_SUM - 0.65;
        if (x + y > maxSum) {
            const excess = (x + y - maxSum) * 0.5;
            x -= excess;
            y -= excess;
            vx = -Math.abs(vx) * bounce;
            vy = -Math.abs(vy) * bounce;
        }

        if (z < 0) {
            this.floorSquish = Math.min(0.22, Math.abs(vz) * 0.04);
            z = 0;
            vz = Math.abs(vz) * bounce;
        } else if (z > GRID_DIM - 0.8) {
            z = GRID_DIM - 0.8;
            vz = -Math.abs(vz) * bounce;
        }

        this.position = { x, y, z };
        this.velocity = { x: vx, y: vy, z: vz };

        const squashX = 1 - this.wallSquishX + this.wallSquishY * 0.5 + this.floorSquish;
        const squashY = 1 - this.wallSquishY + this.wallSquishX * 0.5 - this.floorSquish * 0.8;
        const speed = Math.hypot(vx, vy, vz);

        return {
            gx: x,
            gy: y,
            gz: z,
            vgx: vx,
            vgy: vy,
            vgz: vz,
            cameraX: 0,
            cameraY: 0,
            zoom: 1.5,
            squashX,
            squashY,
            isBracing: this.lastForceMagnitude > 0.55 || speed > 5.2,
            joltIntensity: this.lastForceMagnitude,
        };
    }

    private clamp(val: number, min: number, max: number): number {
        return Math.max(min, Math.min(max, val));
    }
}
