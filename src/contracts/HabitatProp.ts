import type { ActivityId } from "./Activity";
import type { EngineSnapshot } from "./EngineSnapshot";
import type { PropMount, Vec3 } from "./Grid3D";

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
    DUST_SPEED_Z: 0.35,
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

export interface FloorLightShaft {
    readonly startA: { readonly x: number; readonly y: number };
    readonly startB: { readonly x: number; readonly y: number };
    readonly wallSide: "LEFT" | "RIGHT";
    readonly color: string;
    readonly secondaryColor?: string;
    readonly alpha: number;
}

export interface PropStance {
    readonly position: Vec3;
    readonly entryPos?: Vec3;
}

export interface PropRenderContext {
    readonly width: number;
    readonly height: number;
    readonly cameraX: number;
    readonly cameraY: number;
    readonly zoom: number;
    readonly activeProp?: HabitatProp;
    readonly isPropDocked?: boolean;
    readonly activity: ActivityId;
    readonly isCharging: boolean;
    readonly audioLevel: number;
    readonly audioBands: readonly [number, number, number, number];
    readonly timeOfDay: number;
    readonly snapshot?: EngineSnapshot;
}

export interface PropInteractionView {
    readonly dtSec: number;
    readonly phase: number;
    readonly vitality: number;
    readonly mode: string;
    readonly stepElapsedSec: number;
    readonly baseYaw: number;
    lookAt(yaw: number, pitch: number): void;
}

interface SpotCandidate {
    readonly key: string;
    readonly prop?: HabitatProp;
    readonly reachable?: boolean;
}

export interface PropSpotPicker {
    getByKey(key: string): SpotCandidate | undefined;
    pickRandomProp(excludeKey?: string): SpotCandidate | undefined;
}

export type PropConstructor<T extends HabitatProp = HabitatProp> = abstract new (...args: never[]) => T;

export interface HabitatProp<TMotion = unknown, TCanvasCtx = unknown> {
    readonly propId: string;
    readonly position: Vec3;
    readonly flipped: boolean;
    readonly size: Vec3;
    readonly mount: PropMount;
    readonly solid: boolean;
    readonly useYaw?: number;
    readonly dockInside?: boolean;
    readonly entryDir?: { readonly dx: number; readonly dy: number };
    getEffectiveSize(): Vec3;
    getEffectiveFrontDir(): { readonly dx: number; readonly dy: number };
    getLookTarget(): Vec3;
    setGridOrigin?(origin: Vec3): void;
    getWorldCenter(): Vec3;
    getDepth(): number;
    hitTestScreen(screenX: number, screenY: number, renderCtx: PropRenderContext): boolean;
    onTap?(): void;
    getLightSource?(
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): AtmosphereLightSource | null;
    getFloorLightShafts?(timeSec: number, renderCtx: PropRenderContext): readonly FloorLightShaft[] | null;
    draw(
        ctx: TCanvasCtx,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void;
    drawActiveOverlay?(
        ctx: TCanvasCtx,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void;
    enterInteraction?(ctx: PropInteractionView): void;
    updateInteraction?(ctx: PropInteractionView): TMotion;
}
