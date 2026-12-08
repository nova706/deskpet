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

export function projectEnclosurePoint(
    pos: Vec3,
    width: number,
    height: number,
): { x: number; y: number; depthScale: number } {
    const perspectiveSpread = 0.62 + pos.z * 0.38;
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    return {
        x: halfW + pos.x * halfW * 0.88 * perspectiveSpread,
        y: halfH + pos.y * halfH * 0.88 * perspectiveSpread,
        depthScale: 0.42 + pos.z * 0.76,
    };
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
     * Finds the closest visible landmark POI to a normalized screen tap [-1..1].
     */
    findNearestLandmark(
        normX: number,
        normY: number,
        width: number,
        height: number,
        maxPixelDist = 54,
    ): HabitatPoi | null {
        const tapPxX = (normX * 0.5 + 0.5) * width;
        const tapPxY = (normY * 0.5 + 0.5) * height;

        let best: HabitatPoi | null = null;
        let bestDist = maxPixelDist;

        for (const poi of this.pois) {
            if (!poi.visibleLandmark) continue;
            const proj = projectEnclosurePoint(poi.position, width, height);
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
    // --- SLEEPING NESTS (back & floor spots) ---
    { id: "sleep-back-left", category: "SLEEP", position: { x: -0.62, y: 0.82, z: 0.18 }, lookAt: { yaw: 0.25, pitch: 0.22 }, visibleLandmark: true },
    { id: "sleep-back-right", category: "SLEEP", position: { x: 0.62, y: 0.82, z: 0.18 }, lookAt: { yaw: -0.25, pitch: 0.22 }, visibleLandmark: true },
    { id: "sleep-mid-back", category: "SLEEP", position: { x: 0.0, y: 0.84, z: 0.14 }, lookAt: { yaw: 0, pitch: 0.25 }, visibleLandmark: false },

    // --- MUSIC / JAM SPOTS ---
    { id: "jam-center-stage", category: "JAM", position: { x: 0.0, y: 0.15, z: 0.72 }, visibleLandmark: false },
    { id: "jam-front-left", category: "JAM", position: { x: -0.52, y: 0.35, z: 0.72 }, visibleLandmark: true },
    { id: "jam-high-right", category: "JAM", position: { x: 0.52, y: -0.28, z: 0.62 }, visibleLandmark: true },

    // --- INVESTIGATION POINTS OF INTEREST ---
    { id: "inv-top-left-corner", category: "INVESTIGATE", position: { x: -0.78, y: -0.72, z: 0.25 }, lookAt: { yaw: -0.95, pitch: -0.45 }, visibleLandmark: true },
    { id: "inv-top-right-corner", category: "INVESTIGATE", position: { x: 0.78, y: -0.72, z: 0.25 }, lookAt: { yaw: 0.95, pitch: -0.45 }, visibleLandmark: true },
    { id: "inv-back-wall-center", category: "INVESTIGATE", position: { x: 0.08, y: -0.15, z: 0.1 }, lookAt: { yaw: 0.15, pitch: -0.1 }, visibleLandmark: true },
    { id: "inv-floor-left", category: "INVESTIGATE", position: { x: -0.68, y: 0.76, z: 0.48 }, lookAt: { yaw: -0.75, pitch: 0.42 }, visibleLandmark: false },
    { id: "inv-floor-right", category: "INVESTIGATE", position: { x: 0.68, y: 0.76, z: 0.48 }, lookAt: { yaw: 0.75, pitch: 0.42 }, visibleLandmark: false },
    { id: "inv-front-bezel-left", category: "INVESTIGATE", position: { x: -0.82, y: 0.05, z: 0.84 }, lookAt: { yaw: -1.1, pitch: 0.05 }, visibleLandmark: true },
    { id: "inv-front-bezel-right", category: "INVESTIGATE", position: { x: 0.82, y: 0.05, z: 0.84 }, lookAt: { yaw: 1.1, pitch: 0.05 }, visibleLandmark: true },

    // --- SULKING CORNERS ---
    { id: "sulk-back-left", category: "SULK", position: { x: -0.84, y: 0.84, z: 0.12 }, lookAt: { yaw: -1.25, pitch: 0.35 } },
    { id: "sulk-back-right", category: "SULK", position: { x: 0.84, y: 0.84, z: 0.12 }, lookAt: { yaw: 1.25, pitch: 0.35 } },

    // --- IDLE ROAM WAYPOINTS ---
    { id: "roam-mid-left", category: "ROAM", position: { x: -0.55, y: -0.18, z: 0.42 } },
    { id: "roam-mid-right", category: "ROAM", position: { x: 0.55, y: 0.12, z: 0.48 } },
    { id: "roam-deep-center", category: "ROAM", position: { x: 0.0, y: -0.25, z: 0.24 } },
    { id: "roam-low-center", category: "ROAM", position: { x: 0.12, y: 0.45, z: 0.55 } },
    { id: "roam-upper-mid", category: "ROAM", position: { x: -0.2, y: -0.52, z: 0.38 } },
];
