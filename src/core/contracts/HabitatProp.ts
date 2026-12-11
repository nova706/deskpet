import type { ActivityId } from "./Activity";
import { computeIsoDepth, isoToScreen, type IsoPoint } from "../habitat/IsoProjection";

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
    DUST_SPEED_Z: 0.12,
    ORB_BOUNCE_ALPHA: 0.36,
    PROP_BOUNCE_ALPHA: 0.30,
} as const;

export interface AtmosphereLightSource {
    readonly gx: number;
    readonly gy: number;
    readonly gz: number;
    readonly color: string;
    readonly radius: number;
    readonly intensity: number;
}

export interface FloorLightShaft {
    /** Start segment along the wall in grid coordinates */
    readonly startA: { readonly gx: number; readonly gy: number };
    readonly startB: { readonly gx: number; readonly gy: number };
    /** Direction & length along the floor in grid units */
    readonly deltaGx: number;
    readonly deltaGy: number;
    readonly color: string;
    readonly alpha: number;
}

export interface PropFootprint {
    /** Tile span along +gx */
    readonly spanX: number;
    /** Tile span along +gy */
    readonly spanY: number;
    /** Solid height in grid units */
    readonly heightZ: number;
}

export interface PropCollisionBox {
    readonly minGx: number;
    readonly maxGx: number;
    readonly minGy: number;
    readonly maxGy: number;
    readonly minGz: number;
    readonly maxGz: number;
}

export interface PropStance {
    readonly position: IsoPoint;
    readonly yaw: number;
    readonly pitch: number;
    /** If true, the pet faces outward (away from the prop) when docked here */
    readonly backIn?: boolean;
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

export interface IsoOffset {
    readonly dgx?: number;
    readonly dgy?: number;
    readonly dgz?: number;
}

export interface IsoPlacement {
    readonly gx: number;
    readonly gy: number;
    readonly gz?: number;
    readonly offsetX?: number;
    readonly offsetY?: number;
    readonly offsetZ?: number;
    readonly scale?: number;
    /** Where the pet stands/hovers to look at or inspect the prop */
    readonly inspectOffset?: IsoOffset;
    /** Where the pet docks when actively using the prop */
    readonly useOffset?: IsoOffset;
    /** Explicit yaw override when using the prop */
    readonly useYaw?: number;
    /** If true, pet backs into useOffset facing outward (e.g. sleep pod / chair) */
    readonly backInUse?: boolean;
}

export type PropConstructor<T extends HabitatProp = HabitatProp> = abstract new (...args: never[]) => T;

export interface HabitatProp<TMotion = unknown> {
    readonly gx: number;
    readonly gy: number;
    readonly gz: number;
    readonly scale: number;
    readonly footprint: PropFootprint;
    getWorldPosition(): IsoPoint;
    getDepth(): number;
    getCollisionBox(): PropCollisionBox;
    getInspectStance(): PropStance;
    getUseStance(): PropStance;
    hitTestScreen(screenX: number, screenY: number, renderCtx: PropRenderContext): boolean;
    onTap?(): void;
    getLightSource?(
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): AtmosphereLightSource | null;
    getFloorLightShafts?(timeSec: number, renderCtx: PropRenderContext): readonly FloorLightShaft[] | null;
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

/**
 * Shared polymorphic base class for isometric props.
 * Provides 3D grid collision bounds, distinct inspect vs. use stances, and hit-testing.
 */
export abstract class BaseHabitatProp<TMotion = unknown> implements HabitatProp<TMotion> {
    readonly gx: number;
    readonly gy: number;
    readonly gz: number;
    readonly scale: number;
    abstract readonly footprint: PropFootprint;

    private readonly inspectOffset: Required<IsoOffset>;
    private readonly useOffset: Required<IsoOffset>;
    private readonly useYaw?: number;
    private readonly backInUse: boolean;

    constructor(placement: IsoPlacement) {
        this.gx = placement.gx + (placement.offsetX ?? 0);
        this.gy = placement.gy + (placement.offsetY ?? 0);
        this.gz = (placement.gz ?? 0) + (placement.offsetZ ?? 0);
        this.scale = placement.scale ?? 1.0;

        this.inspectOffset = {
            dgx: placement.inspectOffset?.dgx ?? 1.15,
            dgy: placement.inspectOffset?.dgy ?? 1.15,
            dgz: placement.inspectOffset?.dgz ?? 0.45,
        };
        this.useOffset = {
            dgx: placement.useOffset?.dgx ?? 0.85,
            dgy: placement.useOffset?.dgy ?? 0.85,
            dgz: placement.useOffset?.dgz ?? 0.45,
        };
        this.useYaw = placement.useYaw;
        this.backInUse = placement.backInUse ?? false;
    }

    getWorldPosition(): IsoPoint {
        return { gx: this.gx, gy: this.gy, gz: this.gz };
    }

    getDepth(): number {
        return computeIsoDepth(this.getWorldPosition()) - 1;
    }

    getCollisionBox(): PropCollisionBox {
        const hx = this.footprint.spanX * this.scale * 0.5;
        const hy = this.footprint.spanY * this.scale * 0.5;
        return {
            minGx: this.gx - hx,
            maxGx: this.gx + hx,
            minGy: this.gy - hy,
            maxGy: this.gy + hy,
            minGz: this.gz,
            maxGz: this.gz + this.footprint.heightZ * this.scale,
        };
    }

    getInspectStance(): PropStance {
        const position: IsoPoint = {
            gx: this.gx + this.inspectOffset.dgx * this.scale,
            gy: this.gy + this.inspectOffset.dgy * this.scale,
            gz: this.gz + this.inspectOffset.dgz * this.scale,
        };
        return {
            position,
            yaw: this.computeFacingYaw(position),
            pitch: 0.08,
        };
    }

    getUseStance(): PropStance {
        const position: IsoPoint = {
            gx: this.gx + this.useOffset.dgx * this.scale,
            gy: this.gy + this.useOffset.dgy * this.scale,
            gz: this.gz + this.useOffset.dgz * this.scale,
        };
        const yaw = this.useYaw !== undefined ? this.useYaw : this.computeFacingYaw(position);
        return {
            position,
            yaw,
            pitch: 0.06,
            backIn: this.backInUse,
        };
    }

    private computeFacingYaw(fromPos: IsoPoint): number {
        const dgx = this.gx - fromPos.gx;
        const dgy = this.gy - fromPos.gy;
        const screenDx = dgx - dgy;
        const screenDy = (dgx + dgy) * 0.5;
        return Math.atan2(screenDx, Math.max(0.15, screenDy));
    }

    hitTestScreen(screenX: number, screenY: number, renderCtx: PropRenderContext): boolean {
        const { width, height, cameraX, cameraY, zoom } = renderCtx;
        const sx = this.footprint.spanX * this.scale * 0.55;
        const sy = this.footprint.spanY * this.scale * 0.55;
        const hz = this.footprint.heightZ * this.scale;

        const base = isoToScreen({ gx: this.gx, gy: this.gy, gz: this.gz }, width, height, cameraX, cameraY, zoom);
        const top = isoToScreen({ gx: this.gx, gy: this.gy, gz: this.gz + hz }, width, height, cameraX, cameraY, zoom);
        const left = isoToScreen({ gx: this.gx - sx, gy: this.gy + sy, gz: this.gz }, width, height, cameraX, cameraY, zoom);
        const right = isoToScreen({ gx: this.gx + sx, gy: this.gy - sy, gz: this.gz }, width, height, cameraX, cameraY, zoom);

        const pad = 10;
        const minX = Math.min(left.x, right.x, base.x) - pad;
        const maxX = Math.max(left.x, right.x, base.x) + pad;
        const minY = top.y - pad;
        const maxY = Math.max(base.y, left.y, right.y) + pad;

        return screenX >= minX && screenX <= maxX && screenY >= minY && screenY <= maxY;
    }

    abstract draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void;
}
