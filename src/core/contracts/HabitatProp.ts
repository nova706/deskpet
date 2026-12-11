import type { ActivityId } from "./Activity";

export const PROP_PALETTE = {
    BODY_DARK: "#162033",
    BODY_MID: "#1f2d47",
    BODY_LIGHT: "#2b3e61",
    STROKE: "#364d75",
    CYAN: "#38bdf8",
    VIOLET: "#8b5cf6",
    MINT: "#34d399",
    PINK: "#f472b6",
    AMBER: "#fbbf24",
} as const;

export const ATMOSPHERE_CONFIG = {
    DUST_COUNT: 18,
    DUST_SPEED_Y: -0.045,
    DUST_DRIFT_X: 0.03,
    CEILING_FIXTURE_XS: [-1.45, 0.0, 1.45] as const,
    ORB_BOUNCE_ALPHA: 0.36,
    PROP_BOUNCE_ALPHA: 0.30,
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

export interface PropRenderContext {
    readonly width: number;
    readonly height: number;
    readonly cameraX: number;
    readonly activeProp?: HabitatProp;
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

export type PropConstructor<T extends HabitatProp = HabitatProp> = abstract new (...args: never[]) => T;

export interface HabitatProp<TMotion = unknown> {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    /** Optional uniform visual & hit-bounds scale multiplier (defaults to 1.0) */
    readonly scale?: number;
    /** Optional local offset from (x, y, z) where the pet focuses/hovers during interaction */
    readonly interactionOffset?: { readonly dx?: number; readonly dy?: number; readonly dz?: number };
    readonly bounds: PropHitBounds;
    onTap?(): void;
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
