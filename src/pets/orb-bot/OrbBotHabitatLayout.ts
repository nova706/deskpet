import { HabitatLayout, type HabitatPoi } from "../../core/models/HabitatLayout";

export const ORB_BOT_HABITAT_POIS: readonly HabitatPoi[] = [
    // --- SLEEPING & CHARGING DOCKS ---
    { id: "sleep-nest-main", category: "SLEEP", position: { x: -0.95, y: -0.52, z: 0.24 }, visibleLandmark: true },
    { id: "sleep-charge-bay", category: "SLEEP", position: { x: -2.28, y: 0.26, z: 0.42 }, visibleLandmark: true },
    { id: "sleep-mid-floor", category: "SLEEP", position: { x: 0.35, y: 0.78, z: 0.26 }, visibleLandmark: false },

    // --- MUSIC / JAM SPOTS ---
    { id: "jam-speakers-front", category: "JAM", position: { x: 1.05, y: 0.34, z: 0.24 }, visibleLandmark: true },
    { id: "jam-center-stage", category: "JAM", position: { x: 0.0, y: 0.18, z: 0.52 }, visibleLandmark: false },
    { id: "jam-arcade-beats", category: "JAM", position: { x: 1.92, y: 0.25, z: 0.48 }, visibleLandmark: true },

    // --- INTERACTABLE STATION POIs (Single stage anchor; stance computed dynamically) ---
    { id: "inv-charge-core", category: "INVESTIGATE", position: { x: -2.30, y: 0.22, z: 0.42 }, visibleLandmark: true },
    { id: "inv-window-view", category: "INVESTIGATE", position: { x: -1.45, y: -0.18, z: 0.04 }, visibleLandmark: true },
    { id: "inv-holo-terminal", category: "INVESTIGATE", position: { x: -0.15, y: 0.22, z: 0.26 }, visibleLandmark: true },
    { id: "inv-speaker-eq", category: "INVESTIGATE", position: { x: 1.05, y: 0.48, z: 0.12 }, visibleLandmark: true },
    { id: "inv-arcade-screen", category: "INVESTIGATE", position: { x: 2.34, y: 0.24, z: 0.46 }, visibleLandmark: true },

    // --- SULKING CORNERS ---
    { id: "sulk-back-left", category: "SULK", position: { x: -2.38, y: 0.82, z: 0.12 } },
    { id: "sulk-back-right", category: "SULK", position: { x: 2.38, y: 0.82, z: 0.12 } },

    // --- IDLE ROAM WAYPOINTS ---
    { id: "roam-far-left", category: "ROAM", position: { x: -1.75, y: -0.08, z: 0.38 } },
    { id: "roam-mid-left", category: "ROAM", position: { x: -0.78, y: -0.18, z: 0.32 } },
    { id: "roam-center", category: "ROAM", position: { x: 0.0, y: 0.08, z: 0.44 } },
    { id: "roam-mid-right", category: "ROAM", position: { x: 0.82, y: -0.15, z: 0.36 } },
    { id: "roam-far-right", category: "ROAM", position: { x: 1.78, y: 0.12, z: 0.45 } },
];

export function createOrbBotHabitatLayout(): HabitatLayout {
    return new HabitatLayout(ORB_BOT_HABITAT_POIS);
}
