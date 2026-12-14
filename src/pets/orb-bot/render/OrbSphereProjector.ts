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
 * Projects a unit-sphere point (vx, vy, vz) through Orb Bot's swipe-axis rotation,
 * yaw/pitch orientation, and continuous 3D rolling matrix (for mini-games).
 * Shared by both OrbBodyPainter and OrbEyePainter so visor, seam, and eyes never diverge.
 */
export function projectOrbSpherePoint(v: SpherePoint3D, params: SphereRotationParams): SpherePoint3D {
    const { yaw, pitch, spinAngle, spinAxisAngle, navigator } = params;
    const cosAxis = Math.cos(spinAxisAngle);
    const sinAxis = Math.sin(spinAxisAngle);
    const cosPitch = Math.cos(pitch);
    const sinPitch = Math.sin(pitch);

    // 1. Align point into the swipe-direction frame
    const alignedX = v.x * cosAxis + v.y * sinAxis;
    const alignedY = -v.x * sinAxis + v.y * cosAxis;

    // 2. Apply yaw + swipe spinAngle around the aligned meridian, preserving original z-hemisphere
    const baseTheta = Math.atan2(alignedX, v.z);
    const localTheta = baseTheta + yaw + spinAngle;
    const ringScale = Math.hypot(alignedX, v.z);

    const projAlongSpin = Math.sin(localTheta) * ringScale;
    const tiltedZ = Math.cos(localTheta) * ringScale;

    // 3. Apply pitch tilt
    const projPerpSpin = alignedY * cosPitch + tiltedZ * sinPitch;
    const uz = tiltedZ * cosPitch - alignedY * sinPitch;

    // 4. Un-rotate from swipe-direction frame back to orb space
    const ux = projAlongSpin * cosAxis - projPerpSpin * sinAxis;
    const uy = projAlongSpin * sinAxis + projPerpSpin * cosAxis;

    // 5. Apply 3D rolling matrix used during the labyrinth mini-game
    return navigator ? navigator.project(ux, uy, uz) : { x: ux, y: uy, z: uz };
}
