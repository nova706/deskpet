import type { TriggerPayload } from "../../../core/contracts/Trigger";

export interface InertiaState {
    offsetX: number;     // Pixel displacement from screen center
    offsetY: number;     // Pixel displacement from screen center
    depthScale: number;  // > 1 when pressed toward front glass, < 1 when pushed to back wall
    squashX: number;     // Directional bezel/glass squish multiplier
    squashY: number;
    tiltRoll: number;    // Subtle lean from steady gravity tilt
    isBracing: boolean;  // True when fighting high G-force or free-fall
}

export class OrbInertiaPhysics {
    private posX = 0; // Normalized -1..1 within enclosure
    private posY = 0; // Normalized -1..1 within enclosure
    private posZ = 0; // -1 (back wall) .. +1 (front glass)

    private velX = 0;
    private velY = 0;
    private velZ = 0;

    applyCrashImpulse(payload: TriggerPayload | null): void {
        if (!payload) return;
        const power = 6.5 + (payload.intensity ?? 0.7) * 5.5;
        this.velX += (payload.dirX ?? 0) * power;
        this.velY += (payload.dirY ?? 0) * power;
        this.velZ += (payload.dirZ ?? 0) * power;
    }

    update(
        dtSec: number,
        imu: { tiltX: number; tiltY: number; accelX: number; accelY: number; accelZ: number },
        maxTravelX: number,
        maxTravelY: number,
    ): InertiaState {
        // 1. Inertial force opposes acceleration; free-fall (accelZ < 1) pulls toward front glass (+Z)
        const forceX = -imu.accelX * 26;
        const forceY = -imu.accelY * 26;
        const forceZ = (1 - imu.accelZ) * 24;

        // 2. Stiff centering spring ("orb tries to stay centered") + critical damping
        const stiffness = 38;
        const damping = 7.8;

        const accX = forceX - stiffness * this.posX - damping * this.velX;
        const accY = forceY - stiffness * this.posY - damping * this.velY;
        const accZ = forceZ - stiffness * this.posZ - damping * this.velZ;

        this.velX += accX * dtSec;
        this.velY += accY * dtSec;
        this.velZ += accZ * dtSec;

        this.posX += this.velX * dtSec;
        this.posY += this.velY * dtSec;
        this.posZ += this.velZ * dtSec;

        // 3. Clamp against enclosure walls & compute contact flattening ("squish")
        let wallSquishX = 0;
        let wallSquishY = 0;

        if (Math.abs(this.posX) > 1) {
            wallSquishX = Math.min(0.22, (Math.abs(this.posX) - 1) * 0.45);
            this.posX = Math.sign(this.posX);
            this.velX *= -0.35;
        }

        if (Math.abs(this.posY) > 1) {
            wallSquishY = Math.min(0.22, (Math.abs(this.posY) - 1) * 0.45);
            this.posY = Math.sign(this.posY);
            this.velY *= -0.35;
        }

        let glassSquish = 0;
        if (this.posZ > 1) {
            // Face-plant pressed flat against the front glass
            glassSquish = Math.min(0.24, (this.posZ - 1) * 0.5);
            this.posZ = 1;
            this.velZ *= -0.3;
        } else if (this.posZ < -1) {
            // Slammed against the back wall
            glassSquish = Math.min(0.2, (-1 - this.posZ) * 0.45);
            this.posZ = -1;
            this.velZ *= -0.3;
        }

        const depthScale = 1 + this.posZ * 0.28; // 0.72x in back -> 1.28x pressed on screen
        const squashX = 1 - wallSquishX + wallSquishY * 0.6 + glassSquish;
        const squashY = 1 - wallSquishY + wallSquishX * 0.6 + glassSquish;

        const gLoad = Math.hypot(imu.accelX, imu.accelY, 1 - imu.accelZ);
        const isBracing = gLoad > 0.55 || Math.abs(this.posX) > 0.65 || Math.abs(this.posY) > 0.65 || Math.abs(this.posZ) > 0.6;

        return {
            offsetX: this.posX * maxTravelX,
            offsetY: this.posY * maxTravelY,
            depthScale,
            squashX,
            squashY,
            tiltRoll: imu.tiltX * 0.14,
            isBracing,
        };
    }
}
