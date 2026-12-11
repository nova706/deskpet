import type { HabitatProp, PropConstructor } from "../contracts/HabitatProp";
import type { Vec3 } from "./HabitatPhysics";

export type OpenSpotKind = "SLEEP" | "JAM" | "SULK" | "ROAM";

export interface OpenSpot {
    readonly kind: OpenSpotKind;
    readonly position: Vec3;
    readonly lookAt?: { readonly yaw: number; readonly pitch: number };
}

export interface ResolvedSpot {
    /** Serializable key for EngineSnapshot (e.g. "prop:0" or "spot:2") */
    readonly key: string;
    readonly position: Vec3;
    readonly prop?: HabitatProp;
    readonly lookAt?: { readonly yaw: number; readonly pitch: number };
}

/** Centralized tunable constants for 1-point fourth-wall stage geometry & pet sizing */
export const HABITAT_STAGE = {
    /** Room half-width in normalized world units (1.0 = half viewport at z=1) */
    ROOM_HALF_WIDTH: 2.6,
    /** Horizontal & vertical margin factor inside the front glass [0..1] */
    VIEWPORT_FILL: 0.90,
    /** Projected size ratio of back wall (z=0) relative to front glass (z=1) */
    BACK_WALL_SPREAD: 0.7,
    /** Pet scale multiplier at the back wall (z=0) */
    MIN_DEPTH_SCALE: 0.4,
    /** Base pet radius fraction of min(width, height) at front glass (z=1) — sized so pet fits inside props */
    ORB_BASE_RADIUS_RATIO: 0.15,
} as const;

export const ROOM_HALF_WIDTH = HABITAT_STAGE.ROOM_HALF_WIDTH;

export interface InteractionStance {
    readonly position: Vec3;
    readonly lookAt: { readonly yaw: number; readonly pitch: number };
}

export const INTERACTION_STANCE_TUNING = {
    /** Horizontal offset (world units) beside a prop so the pet stands cleanly next to it */
    SIDE_OFFSET_X: 0.42,
    /** Minimum forward clearance (z) from the back wall so the pet never clips into wall props */
    MIN_INTERACT_Z: 0.24,
    /** Depth offset in front of back-wall props */
    FRONT_CLEARANCE_Z: 0.16,
    /** X threshold beyond which a prop is treated as mounted on the left/right side walls */
    SIDE_WALL_X_THRESHOLD: 1.75,
} as const;

/**
 * Dynamically computes where the pet should hover and look when interacting with a stage POI,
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
                yaw: sign * (Math.PI * 0.5),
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
    const dz = poiPos.z - stancePos.z;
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
    private readonly propSpots: ResolvedSpot[];
    private readonly openSpots: ResolvedSpot[];

    constructor(
        private readonly props: readonly HabitatProp[] = [],
        rawOpenSpots: readonly OpenSpot[] = [],
    ) {
        this.propSpots = props.map((prop, i) => {
            const s = prop.scale ?? 1;
            return {
                key: `prop:${i}`,
                position: {
                    x: prop.x + (prop.interactionOffset?.dx ?? 0) * s,
                    y: prop.y + (prop.interactionOffset?.dy ?? 0) * s,
                    z: prop.z + (prop.interactionOffset?.dz ?? 0) * s,
                },
                prop,
            };
        });
        this.openSpots = rawOpenSpots.map((spot, i) => ({
            key: `spot:${i}`,
            position: spot.position,
            lookAt: spot.lookAt,
        }));
        this.rawOpenSpots = rawOpenSpots;
    }

    private readonly rawOpenSpots: readonly OpenSpot[];

    getProps(): readonly HabitatProp[] {
        return this.props;
    }

    /** Returns all placed prop instances matching the given prop class */
    findProps<T extends HabitatProp>(ctor: PropConstructor<T>): T[] {
        return this.props.filter((p): p is T => p instanceof ctor);
    }

    /** Returns true if at least one instance of the given prop class exists in the habitat */
    hasProp<T extends HabitatProp>(ctor: PropConstructor<T>): boolean {
        return this.props.some((p) => p instanceof ctor);
    }

    /** Returns the serializable spot key (e.g. "prop:0") for a specific prop instance */
    getKeyForProp(prop: HabitatProp): string | undefined {
        return this.propSpots.find((s) => s.prop === prop)?.key;
    }

    /** Resolves a serializable key ("prop:0" or "spot:2") back to a world-space spot */
    getByKey(key: string): ResolvedSpot | undefined {
        return (
            this.propSpots.find((s) => s.key === key) ??
            this.openSpots.find((s) => s.key === key)
        );
    }

    /**
     * Picks a random spot from any matching prop classes and/or open room spot kinds.
     * Example: layout.pickSpot([BedProp, ChargerProp], "SLEEP", currentKey)
     */
    pickSpot(
        propClasses: readonly PropConstructor[],
        openKind?: OpenSpotKind,
        excludeKey?: string,
    ): ResolvedSpot {
        const candidates: ResolvedSpot[] = [];

        for (const spot of this.propSpots) {
            if (spot.prop && propClasses.some((ctor) => spot.prop instanceof ctor)) {
                candidates.push(spot);
            }
        }

        if (openKind) {
            this.rawOpenSpots.forEach((raw, i) => {
                if (raw.kind === openKind) {
                    candidates.push(this.openSpots[i]);
                }
            });
        }

        if (candidates.length === 0) {
            return {
                key: "fallback-center",
                position: { x: 0, y: 0.1, z: 0.5 },
            };
        }

        const filtered =
            excludeKey && candidates.length > 1
                ? candidates.filter((c) => c.key !== excludeKey)
                : candidates;

        return filtered[Math.floor(Math.random() * filtered.length)];
    }

    /** Picks a random prop instance from the habitat */
    pickRandomProp(excludeKey?: string): ResolvedSpot | undefined {
        if (this.propSpots.length === 0) return undefined;
        const filtered =
            excludeKey && this.propSpots.length > 1
                ? this.propSpots.filter((s) => s.key !== excludeKey)
                : this.propSpots;
        return filtered[Math.floor(Math.random() * filtered.length)];
    }
}
