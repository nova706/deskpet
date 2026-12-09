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
    constructor(private readonly pois: HabitatPoi[] = DEFAULT_HABITAT_POIS) {}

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

export const DEFAULT_HABITAT_POIS: HabitatPoi[] = [
    // --- SLEEPING & CHARGING DOCKS (Orb fits inside the props) ---
    { id: "sleep-nest-main", category: "SLEEP", position: { x: -0.95, y: -0.34, z: 0.24 }, lookAt: { yaw: 0.0, pitch: 0.28 }, visibleLandmark: true },
    { id: "sleep-charge-bay", category: "SLEEP", position: { x: -2.28, y: 0.26, z: 0.42 }, lookAt: { yaw: 0.55, pitch: 0.08 }, visibleLandmark: true },
    { id: "sleep-mid-floor", category: "SLEEP", position: { x: 0.35, y: 0.78, z: 0.26 }, lookAt: { yaw: 0, pitch: 0.25 }, visibleLandmark: false },

    // --- MUSIC / JAM SPOTS (In front of back-wall speaker tower) ---
    { id: "jam-speakers-front", category: "JAM", position: { x: 1.05, y: 0.34, z: 0.24 }, visibleLandmark: true },
    { id: "jam-center-stage", category: "JAM", position: { x: 0.0, y: 0.18, z: 0.52 }, visibleLandmark: false },
    { id: "jam-arcade-beats", category: "JAM", position: { x: 1.92, y: 0.25, z: 0.48 }, visibleLandmark: true },

    // --- INVESTIGATION POINTS OF INTEREST ---
    { id: "inv-charge-core", category: "INVESTIGATE", position: { x: -2.02, y: 0.18, z: 0.44 }, lookAt: { yaw: -1.45, pitch: -0.05 }, visibleLandmark: true },
    { id: "inv-window-view", category: "INVESTIGATE", position: { x: -1.45, y: -0.18, z: 0.16 }, lookAt: { yaw: -2.15, pitch: -0.12 }, visibleLandmark: true },
    { id: "inv-holo-terminal", category: "INVESTIGATE", position: { x: -0.15, y: 0.22, z: 0.26 }, lookAt: { yaw: -2.1, pitch: -0.15 }, visibleLandmark: true },
    { id: "inv-speaker-eq", category: "INVESTIGATE", position: { x: 1.05, y: -0.08, z: 0.24 }, lookAt: { yaw: 2.05, pitch: -0.18 }, visibleLandmark: true },
    { id: "inv-arcade-screen", category: "INVESTIGATE", position: { x: 1.96, y: 0.22, z: 0.48 }, lookAt: { yaw: 1.55, pitch: 0.05 }, visibleLandmark: true },

    // --- SULKING CORNERS ---
    { id: "sulk-back-left", category: "SULK", position: { x: -2.38, y: 0.82, z: 0.12 }, lookAt: { yaw: -2.25, pitch: 0.35 } },
    { id: "sulk-back-right", category: "SULK", position: { x: 2.38, y: 0.82, z: 0.12 }, lookAt: { yaw: 2.25, pitch: 0.35 } },

    // --- IDLE ROAM WAYPOINTS ---
    { id: "roam-far-left", category: "ROAM", position: { x: -1.75, y: -0.08, z: 0.38 } },
    { id: "roam-mid-left", category: "ROAM", position: { x: -0.78, y: -0.18, z: 0.32 } },
    { id: "roam-center", category: "ROAM", position: { x: 0.0, y: 0.08, z: 0.44 } },
    { id: "roam-mid-right", category: "ROAM", position: { x: 0.82, y: -0.15, z: 0.36 } },
    { id: "roam-far-right", category: "ROAM", position: { x: 1.78, y: 0.12, z: 0.45 } },
];
