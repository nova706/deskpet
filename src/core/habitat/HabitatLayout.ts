import type { Vec3 } from "./HabitatPhysics";

export type PoiCategory = "SLEEP" | "JAM" | "INVESTIGATE" | "SULK" | "ROAM";

export interface HabitatPoi {
    readonly id: string;
    readonly category: PoiCategory;
    readonly position: Vec3;
    /** Optional gaze direction [yaw, pitch] when inspecting or resting at this spot */
    readonly lookAt?: { yaw: number; pitch: number };
    /** Whether to render a subtle visual landmark in the enclosure */
    readonly visibleLandmark?: boolean;
}

/** Centralized tunable constants for 1-point fourth-wall stage geometry & orb sizing */
export const HABITAT_STAGE = {
    /** Room half-width in normalized world units (1.0 = half viewport at z=1) */
    ROOM_HALF_WIDTH: 2.6,
    /** Horizontal & vertical margin factor inside the front glass [0..1] */
    VIEWPORT_FILL: 0.88,
    /** Projected size ratio of back wall (z=0) relative to front glass (z=1) */
    BACK_WALL_SPREAD: 0.54,
    /** Orb scale multiplier at the back wall (z=0) */
    MIN_DEPTH_SCALE: 0.36,
    /** Base orb radius fraction of min(width, height) at front glass (z=1) — sized so orb fits inside props */
    ORB_BASE_RADIUS_RATIO: 0.155,
} as const;

export const ROOM_HALF_WIDTH = HABITAT_STAGE.ROOM_HALF_WIDTH;

export interface InteractionStance {
    readonly position: Vec3;
    readonly lookAt: { readonly yaw: number; readonly pitch: number };
}

export const INTERACTION_STANCE_TUNING = {
    /** Horizontal offset (world units) beside a prop so the orb stands cleanly next to it */
    SIDE_OFFSET_X: 0.42,
    /** Minimum forward clearance (z) from the back wall so the orb never clips into wall props */
    MIN_INTERACT_Z: 0.24,
    /** Depth offset in front of back-wall props */
    FRONT_CLEARANCE_Z: 0.16,
    /** X threshold beyond which a prop is treated as mounted on the left/right side walls */
    SIDE_WALL_X_THRESHOLD: 1.75,
} as const;

/**
 * Dynamically computes where the orb should hover and look when interacting with a stage POI,
 * placing it in a 75°–95° over-the-shoulder or side-profile stance so its eyes stay visible.
 */
export function computeInteractionStance(poiPos: Vec3): InteractionStance {
    const sign = poiPos.x >= 0 ? 1 : -1;
    const isSideWall = Math.abs(poiPos.x) >= INTERACTION_STANCE_TUNING.SIDE_WALL_X_THRESHOLD;

    if (isSideWall) {
        const stancePos: Vec3 = {
            x: poiPos.x - sign * INTERACTION_STANCE_TUNING.SIDE_OFFSET_X,
            y: poiPos.y,
            z: Math.max(INTERACTION_STANCE_TUNING.MIN_INTERACT_Z, poiPos.z),
        };
        return {
            position: stancePos,
            lookAt: {
                yaw: sign * (Math.PI * 0.5), // 90° profile facing left/right wall
                pitch: Math.max(-0.4, Math.min(0.4, poiPos.y * 0.35)),
            },
        };
    }

    // Back-wall or interior prop: offset slightly toward room center & forward in Z
    const offsetDir = Math.abs(poiPos.x) < 0.15 ? 1 : -sign;
    const stancePos: Vec3 = {
        x: poiPos.x + offsetDir * INTERACTION_STANCE_TUNING.SIDE_OFFSET_X,
        y: poiPos.y,
        z: Math.max(
            INTERACTION_STANCE_TUNING.MIN_INTERACT_Z,
            poiPos.z + INTERACTION_STANCE_TUNING.FRONT_CLEARANCE_Z,
        ),
    };

    const dx = poiPos.x - stancePos.x;
    const dz = poiPos.z - stancePos.z; // negative when prop is behind stance
    // Angle toward prop clamped to [1.25..1.72 rad] (~72°–98°) so eyes remain readable over-the-shoulder
    const rawAngle = Math.abs(Math.atan2(dx, dz));
    const clampedYaw = Math.max(1.25, Math.min(1.72, rawAngle));

    return {
        position: stancePos,
        lookAt: {
            yaw: (dx >= 0 ? 1 : -1) * clampedYaw,
            pitch: Math.max(-0.4, Math.min(0.4, poiPos.y * 0.35)),
        },
    };
}

export function projectEnclosurePoint(
    pos: Vec3,
    width: number,
    height: number,
    cameraX = 0,
): { x: number; y: number; depthScale: number } {
    const spreadSpan = 1 - HABITAT_STAGE.BACK_WALL_SPREAD;
    const perspectiveSpread = HABITAT_STAGE.BACK_WALL_SPREAD + pos.z * spreadSpan;
    const scaleSpan = 1 - HABITAT_STAGE.MIN_DEPTH_SCALE;
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    return {
        x: halfW + (pos.x - cameraX) * halfW * HABITAT_STAGE.VIEWPORT_FILL * perspectiveSpread,
        y: halfH + pos.y * halfH * HABITAT_STAGE.VIEWPORT_FILL * perspectiveSpread,
        depthScale: HABITAT_STAGE.MIN_DEPTH_SCALE + pos.z * scaleSpan,
    };
}

export function screenToWorldX(
    normScreenX: number,
    z: number,
    cameraX = 0,
): number {
    const spreadSpan = 1 - HABITAT_STAGE.BACK_WALL_SPREAD;
    const perspectiveSpread = HABITAT_STAGE.BACK_WALL_SPREAD + z * spreadSpan;
    return cameraX + normScreenX / (HABITAT_STAGE.VIEWPORT_FILL * perspectiveSpread);
}

/**
 * Maps a single-tap screen coordinate [-1..1] to an interior room point (never pressed against the glass).
 * Taps higher on the screen map deeper toward the back wall (z ~ 0.16); taps lower on the floor map mid-room (z ~ 0.52).
 */
export function screenTapToInteriorPoint(
    normScreenX: number,
    normScreenY: number,
    cameraX = 0,
): Vec3 {
    // Back wall floor line is around normScreenY = +0.47; front floor is +0.88
    const floorT = Math.max(0, Math.min(1, (normScreenY - 0.35) / 0.55));
    const z = 0.16 + floorT * 0.38;
    const x = screenToWorldX(normScreenX, z, cameraX);
    const spreadSpan = 1 - HABITAT_STAGE.BACK_WALL_SPREAD;
    const perspectiveSpread = HABITAT_STAGE.BACK_WALL_SPREAD + z * spreadSpan;
    const y = Math.max(-0.82, Math.min(0.84, normScreenY / (HABITAT_STAGE.VIEWPORT_FILL * perspectiveSpread)));
    return { x, y, z };
}

export class HabitatLayout {
    constructor(private readonly pois: readonly HabitatPoi[] = []) { }

    getAll(): readonly HabitatPoi[] {
        return this.pois;
    }

    getById(id: string): HabitatPoi | undefined {
        return this.pois.find((p) => p.id === id);
    }

    pickRandom(category: PoiCategory, excludeId?: string): HabitatPoi {
        const matching = this.pois.filter((p) => p.category === category);
        if (matching.length === 0) {
            return {
                id: "fallback-center",
                category,
                position: { x: 0, y: 0.1, z: 0.5 },
            };
        }

        const filtered =
            excludeId && matching.length > 1
                ? matching.filter((p) => p.id !== excludeId)
                : matching;

        return filtered[Math.floor(Math.random() * filtered.length)];
    }

    /**
     * Finds the closest visible landmark/prop POI to a normalized screen tap [-1..1] at the current cameraX.
     */
    findNearestLandmark(
        normX: number,
        normY: number,
        width: number,
        height: number,
        maxPixelDist = 68,
        cameraX = 0,
    ): HabitatPoi | null {
        const tapPxX = (normX * 0.5 + 0.5) * width;
        const tapPxY = (normY * 0.5 + 0.5) * height;

        let best: HabitatPoi | null = null;
        let bestDist = maxPixelDist;

        for (const poi of this.pois) {
            if (!poi.visibleLandmark) continue;
            const proj = projectEnclosurePoint(poi.position, width, height, cameraX);
            const d = Math.hypot(proj.x - tapPxX, proj.y - tapPxY);
            if (d < bestDist) {
                bestDist = d;
                best = poi;
            }
        }

        return best;
    }
}
