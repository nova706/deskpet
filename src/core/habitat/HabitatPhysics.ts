import type { HabitatSnapshot } from "../contracts/EngineSnapshot";
import { HABITAT_STAGE, ROOM_HALF_WIDTH } from "../habitat/HabitatLayout";

export interface Vec3 {
    x: number;
    y: number;
    z: number;
}

export interface HabitatConfig {
    springStiffness?: number;
    damping?: number;
    wallRestitution?: number;
    accelSensitivity?: number;
    gravityFilterAlpha?: number;
    wallMargin?: number;
}

export class HabitatPhysics {
    public position: Vec3 = { x: 0, y: 0.1, z: 0.55 };
    public velocity: Vec3 = { x: 0, y: 0, z: 0 };
    public target: Vec3 = { x: 0, y: 0.1, z: 0.55 };

    private speedMultiplier = 1.0;
    private isFreeFalling = false;

    // Low-pass resting gravity vector so flat-on-table vs held-upright doesn't break physics
    private baselineGravity: Vec3 | null = null;
    private lastImpulseMagnitude = 0;

    private wallSquishX = 0;
    private wallSquishY = 0;
    private glassSquish = 0;

    private readonly config: Required<HabitatConfig>;

    constructor(config: HabitatConfig = {}) {
        this.config = {
            springStiffness: config.springStiffness ?? 18.0,
            damping: config.damping ?? 4.6,
            wallRestitution: config.wallRestitution ?? 0.42,
            accelSensitivity: config.accelSensitivity ?? 2.2,
            gravityFilterAlpha: config.gravityFilterAlpha ?? 0.08,
            wallMargin: config.wallMargin ?? 0.08,
        };
    }

    public setTarget(target: Partial<Vec3>, speedMultiplier = 1.0): void {
        const m = this.config.wallMargin;
        const maxX = ROOM_HALF_WIDTH - m;
        if (target.x !== undefined) this.target.x = this.clamp(target.x, -maxX, maxX);
        if (target.y !== undefined) this.target.y = this.clamp(target.y, -1 + m, 1 - m);
        if (target.z !== undefined) this.target.z = this.clamp(target.z, m, 1 - m * 0.4);
        this.speedMultiplier = speedMultiplier;
        this.isFreeFalling = false;
    }

    public setFreeFloating(free: boolean): void {
        this.isFreeFalling = free;
    }

    public applyImpulse(impulse: Vec3): void {
        this.velocity.x += impulse.x;
        this.velocity.y += impulse.y;
        this.velocity.z += impulse.z;
    }

    /**
     * Processes raw accelerometer values (in G's). Adapts to whatever orientation
     * the device rests at and applies sudden changes/jerks as impulses inside the 3D box.
     */
    public processAccelerometer(rawX: number, rawY: number, rawZ: number): number {
        if (this.baselineGravity === null) {
            this.baselineGravity = { x: rawX, y: rawY, z: rawZ };
            return 0;
        }

        const alpha = this.config.gravityFilterAlpha;
        const deltaX = rawX - this.baselineGravity.x;
        const deltaY = rawY - this.baselineGravity.y;
        const deltaZ = rawZ - this.baselineGravity.z;

        this.baselineGravity.x += deltaX * alpha;
        this.baselineGravity.y += deltaY * alpha;
        this.baselineGravity.z += deltaZ * alpha;

        const deadzone = 0.05;
        const fx = Math.abs(deltaX) > deadzone ? deltaX : 0;
        const fy = Math.abs(deltaY) > deadzone ? deltaY : 0;
        const fz = Math.abs(deltaZ) > deadzone ? deltaZ : 0;

        // Inertial force opposes device acceleration
        const sens = this.config.accelSensitivity;
        this.applyImpulse({
            x: -fx * sens * 0.28,
            y: -fy * sens * 0.28,
            z: -fz * sens * 0.24,
        });

        this.lastImpulseMagnitude = Math.hypot(fx, fy, fz);
        return this.lastImpulseMagnitude;
    }

    public update(dtSec: number): HabitatSnapshot {
        const step = Math.min(dtSec, 0.05);

        if (!this.isFreeFalling) {
            const stiffness = this.config.springStiffness * this.speedMultiplier;
            const ax = (this.target.x - this.position.x) * stiffness;
            const ay = (this.target.y - this.position.y) * stiffness;
            const az = (this.target.z - this.position.z) * stiffness;

            this.velocity.x += ax * step;
            this.velocity.y += ay * step;
            this.velocity.z += az * step;
        }

        const dampFactor = Math.exp(-this.config.damping * step);
        this.velocity.x *= dampFactor;
        this.velocity.y *= dampFactor;
        this.velocity.z *= dampFactor;

        this.position.x += this.velocity.x * step;
        this.position.y += this.velocity.y * step;
        this.position.z += this.velocity.z * step;

        this.resolveWallCollisions(step);

        // z = 0 (back wall) -> scale 0.36; z = 1 (front glass) -> scale 1.00
        const depthScale = HABITAT_STAGE.MIN_DEPTH_SCALE + this.position.z * (1 - HABITAT_STAGE.MIN_DEPTH_SCALE);
        const depthFog = 1.0 - this.position.z;

        const squashX = 1 - this.wallSquishX + this.wallSquishY * 0.55 + this.glassSquish;
        const squashY = 1 - this.wallSquishY + this.wallSquishX * 0.55 + this.glassSquish;

        const speed = Math.hypot(this.velocity.x, this.velocity.y, this.velocity.z);
        const isBracing = this.lastImpulseMagnitude > 0.55 || speed > 2.2;

        return {
            cameraX: 0,
            x: this.position.x,
            y: this.position.y,
            z: this.position.z,
            vx: this.velocity.x,
            vy: this.velocity.y,
            vz: this.velocity.z,
            depthScale,
            depthFog,
            squashX,
            squashY,
            isBracing,
            joltIntensity: this.lastImpulseMagnitude,
        };
    }

    private resolveWallCollisions(step: number): void {
        const m = this.config.wallMargin;
        const maxX = ROOM_HALF_WIDTH - m;
        const bounce = this.config.wallRestitution;
        const decay = Math.exp(-step * 14);

        this.wallSquishX *= decay;
        this.wallSquishY *= decay;
        this.glassSquish *= decay;

        if (this.position.x < -maxX) {
            this.wallSquishX = Math.min(0.22, Math.abs(this.velocity.x) * 0.08);
            this.position.x = -maxX;
            this.velocity.x = Math.abs(this.velocity.x) * bounce;
        } else if (this.position.x > maxX) {
            this.wallSquishX = Math.min(0.22, Math.abs(this.velocity.x) * 0.08);
            this.position.x = maxX;
            this.velocity.x = -Math.abs(this.velocity.x) * bounce;
        }

        if (this.position.y < -1 + m) {
            this.wallSquishY = Math.min(0.22, Math.abs(this.velocity.y) * 0.08);
            this.position.y = -1 + m;
            this.velocity.y = Math.abs(this.velocity.y) * bounce;
        } else if (this.position.y > 1 - m) {
            this.wallSquishY = Math.min(0.22, Math.abs(this.velocity.y) * 0.08);
            this.position.y = 1 - m;
            this.velocity.y = -Math.abs(this.velocity.y) * bounce;
        }

        if (this.position.z < m) {
            this.glassSquish = Math.min(0.2, Math.abs(this.velocity.z) * 0.08);
            this.position.z = m;
            this.velocity.z = Math.abs(this.velocity.z) * bounce;
        } else if (this.position.z > 1 - m * 0.4) {
            this.glassSquish = Math.min(0.24, Math.abs(this.velocity.z) * 0.09);
            this.position.z = 1 - m * 0.4;
            this.velocity.z = -Math.abs(this.velocity.z) * bounce;
        }
    }

    private clamp(val: number, min: number, max: number): number {
        return Math.max(min, Math.min(max, val));
    }
}
