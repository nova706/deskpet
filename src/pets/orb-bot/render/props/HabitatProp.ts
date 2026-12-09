import type { ActivityId } from "../../../../core/contracts/Activity";
import type { RoutineContext } from "../../activities/routines/OrbActivityRoutine";
import type { ActivityChoreography } from "../OrbActivityChoreographer";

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

export interface PropRenderContext {
    readonly width: number;
    readonly height: number;
    readonly cameraX: number;
    readonly activePoiId?: string;
    readonly activity: ActivityId;
    readonly isCharging: boolean;
    readonly audioLevel: number;
}

export interface PropInteractionContext extends RoutineContext {
    readonly mode: string;
    readonly stepElapsedSec: number;
    readonly baseLookAt: { readonly yaw: number; readonly pitch: number };
}

export interface HabitatProp {
    readonly id: string;
    readonly poiId: string;
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly frontShellZ?: number;
    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void;
    drawForegroundLayer?(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void;
    /** Optional hook called when the orb arrives at this prop to interact */
    enterInteraction?(ctx: PropInteractionContext): void;
    /** Optional per-frame orb choreography while interacting with this prop */
    updateInteraction?(ctx: PropInteractionContext): ActivityChoreography;
}
