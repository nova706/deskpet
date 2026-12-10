import type { ActivityId } from "./Activity";

/**
 * Semantic capabilities a prop or room anchor offers to any pet or multi-step event.
 * Extensible via custom string literals without modifying core contracts.
 */
export type PropAffordance =
    | "SLEEP"
    | "CHARGE"
    | "JAM"
    | "INVESTIGATE"
    | "ARCADE_PLAY"
    | "OBSERVE_EXTERIOR"
    | "TACTICAL_CONSOLE"
    | "HIDE_SPOT"
    | "SULK"
    | "ROAM"
    | (string & {});

export const ATMOSPHERE_CONFIG = {
    DUST_COUNT: 18,
    DUST_SPEED_Y: -0.045,
    DUST_DRIFT_X: 0.03,
    CEILING_FIXTURE_XS: [-1.45, 0.0, 1.45] as const,
    ORB_BOUNCE_ALPHA: 0.26,
    PROP_BOUNCE_ALPHA: 0.22,
    TAP_FLASH_DECAY_PER_SEC: 2.4,
} as const;

export interface AtmosphereLightSource {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly color: string;
    readonly radius: number;
    readonly intensity: number;
}

export interface PropHitBounds {
    readonly w: number;
    readonly h: number;
    /** 0 = left, 0.5 = center, 1 = right */
    readonly anchorX: number;
    /** 0 = top, 0.5 = center, 1 = bottom */
    readonly anchorY: number;
}

/**
 * Declares an interaction/navigation anchor relative to a prop's (x, y, z) placement.
 * Moving the prop automatically moves all of its emitted POIs.
 */
export interface PropPoiSpec {
    readonly id: string;
    readonly affordances: readonly PropAffordance[];
    /** Local X offset from prop.x (defaults to 0) */
    readonly dx?: number;
    /** Local Y offset from prop.y (defaults to 0) */
    readonly dy?: number;
    /** Local Z offset from prop.z (defaults to 0) */
    readonly dz?: number;
    readonly visibleLandmark?: boolean;
    readonly lookAt?: { readonly yaw: number; readonly pitch: number };
}

export interface PropRenderContext {
    readonly width: number;
    readonly height: number;
    readonly cameraX: number;
    readonly activePoiId?: string;
    readonly activity: ActivityId;
    readonly isCharging: boolean;
    readonly audioLevel: number;
    readonly audioBands: readonly [number, number, number, number];
}

export interface PropInteractionView {
    readonly dtSec: number;
    readonly phase: number;
    readonly vitality: number;
    readonly mode: string;
    readonly stepElapsedSec: number;
    readonly baseLookAt: { readonly yaw: number; readonly pitch: number };
    lookAt(yaw: number, pitch: number): void;
}

export interface HabitatProp<TMotion = unknown> {
    readonly id: string;
    /** Primary POI id associated with this prop (used for focus & tap-to-inspect routing) */
    readonly poiId: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    /** Logical silhouette bounds for accurate screen hit-testing */
    readonly bounds: PropHitBounds;
    /** Capabilities this prop supports for pet activities and multi-step world events */
    readonly affordances?: readonly PropAffordance[];
    /** Optional relative POI anchors; if omitted, a single POI is derived from (poiId, x, y, z) */
    readonly poiSpecs?: readonly PropPoiSpec[];
    /** Optional tap feedback trigger when clicked by the user */
    onTap?(): void;
    /** Optional dynamic floor/wall bounce light emitted by this prop */
    getLightSource?(
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): AtmosphereLightSource | null;
    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void;
    drawActiveOverlay?(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void;
    enterInteraction?(ctx: PropInteractionView): void;
    updateInteraction?(ctx: PropInteractionView): TMotion;
}
