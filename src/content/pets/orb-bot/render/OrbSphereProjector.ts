import type { OrbLocomotion } from "./OrbLocomotion";

export interface SpherePoint3D {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}

export interface SphereRotationParams {
    readonly yaw: number;
    readonly pitch: number;
    readonly spinAngle: number;
    readonly spinAxisAngle: number;
    readonly navigator?: OrbLocomotion;
}

/**
 * Projects a unit-sphere point (vx, vy, vz) through Orb Bot's local pitch tilt,
 * yaw orientation, swipe-axis spin, and continuous 3D rolling matrix.
 */
export function projectOrbSpherePoint(v: SpherePoint3D, params: SphereRotationParams): SpherePoint3D {
    const { yaw, pitch, spinAngle, spinAxisAngle, navigator } = params;
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);

    // 1. Apply local head pitch FIRST (around horizontal X axis) so looking up/down
    // works identically whether facing forward or turned 90° toward a wall prop
    const pitchedY = v.y * cosPitch + v.z * sinPitch;
    const pitchedZ = v.z * cosPitch - v.y * sinPitch;

    // 2. Apply horizontal yaw around vertical Y axis
    const cosYaw = Math.cos(yaw);
    const sinYaw = Math.sin(yaw);
    const yawedX = v.x * cosYaw + pitchedZ * sinYaw;
    const yawedZ = pitchedZ * cosYaw - v.x * sinYaw;

    // 3. Apply swipe spinAngle around the swipe-direction axis
    const cosAxis = Math.cos(spinAxisAngle);
    const sinAxis = Math.sin(spinAxisAngle);
    const alignedX = yawedX * cosAxis + pitchedY * sinAxis;
    const alignedY = -yawedX * sinAxis + pitchedY * cosAxis;

    const baseTheta = Math.atan2(alignedX, yawedZ);
    const localTheta = baseTheta + spinAngle;
    const ringScale = Math.hypot(alignedX, yawedZ);

    const projAlongSpin = Math.sin(localTheta) * ringScale;
    const uz = Math.cos(localTheta) * ringScale;

    const ux = projAlongSpin * cosAxis - alignedY * sinAxis;
    const uy = projAlongSpin * sinAxis + alignedY * cosAxis;

    // 4. Apply 3D rolling matrix used during the labyrinth mini-game
    return navigator ? navigator.project(ux, uy, uz) : { x: ux, y: uy, z: uz };
}
