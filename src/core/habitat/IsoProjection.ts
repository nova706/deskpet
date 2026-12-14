export interface IsoPoint {
    readonly gx: number;
    readonly gy: number;
    readonly gz: number;
}

export interface ScreenPoint {
    readonly x: number;
    readonly y: number;
}

export const ISO_STAGE = {
    /** Global grid dimensions in tiles [0..GRID_W] x [0..GRID_D] */
    GRID_W: 8,
    GRID_D: 8,
    /** Global wall height in grid units (taller verticality matching isometric diorama scale) */
    WALL_HEIGHT: 4.2,
    /** Half-width of one isometric tile at zoom = 1.0 (2:1 ratio => tileHalfH = 26) */
    TILE_HALF_W: 52,
    TILE_HALF_H: 26,
    /** Default camera zoom scale */
    DEFAULT_ZOOM: 1.5,
    /** Pet-agnostic scale factor relative to a 1-tile unit */
    PET_SCALE: 0.7,
    /** Diagonal sum (gx + gy) where the front observation glass slices horizontally across the floor */
    FRONT_GLASS_SUM: 14.2,
} as const;

/**
 * Projects isometric grid coordinates (gx, gy, gz) to screen pixels.
 * +gx = down-right, +gy = down-left, +gz = straight up.
 */
export function isoToScreen(
    pos: IsoPoint,
    viewportW: number,
    viewportH: number,
    cameraX = 0,
    cameraY = 0,
    zoom: number = ISO_STAGE.DEFAULT_ZOOM,
): ScreenPoint {
    const hw = ISO_STAGE.TILE_HALF_W * zoom;
    const hh = ISO_STAGE.TILE_HALF_H * zoom;

    const worldPxX = (pos.gx - pos.gy) * hw;
    const worldPxY = (pos.gx + pos.gy) * hh - pos.gz * hh * 2;

    return {
        x: viewportW * 0.5 + worldPxX - cameraX * zoom,
        y: viewportH * 0.5 + worldPxY - cameraY * zoom,
    };
}

/**
 * Unprojects a screen pixel coordinate onto a horizontal plane at elevation `gz`.
 */
function screenToIso(
    screenX: number,
    screenY: number,
    viewportW: number,
    viewportH: number,
    cameraX = 0,
    cameraY = 0,
    gz = 0,
    zoom: number = ISO_STAGE.DEFAULT_ZOOM,
): IsoPoint {
    const hw = ISO_STAGE.TILE_HALF_W * zoom;
    const hh = ISO_STAGE.TILE_HALF_H * zoom;

    const worldPxX = screenX - viewportW * 0.5 + cameraX * zoom;
    const worldPxY = screenY - viewportH * 0.5 + cameraY * zoom + gz * hh * 2;

    const gx = (worldPxX / hw + worldPxY / hh) * 0.5;
    const gy = (worldPxY / hh - worldPxX / hw) * 0.5;

    return { gx, gy, gz };
}

/**
 * Clamps a screen tap to an interior walkable floor coordinate inside the room walls
 * and behind the front observation glass.
 */
export function screenTapToFloorPoint(
    screenX: number,
    screenY: number,
    viewportW: number,
    viewportH: number,
    cameraX = 0,
    cameraY = 0,
    margin = 0.85,
    zoom: number = ISO_STAGE.DEFAULT_ZOOM,
): IsoPoint {
    const raw = screenToIso(screenX, screenY, viewportW, viewportH, cameraX, cameraY, 0, zoom);
    let gx = Math.max(margin, Math.min(ISO_STAGE.GRID_W - margin, raw.gx));
    let gy = Math.max(margin, Math.min(ISO_STAGE.GRID_D - margin, raw.gy));

    const maxSum = ISO_STAGE.FRONT_GLASS_SUM - 0.55;
    if (gx + gy > maxSum) {
        const excess = (gx + gy - maxSum) * 0.5;
        gx = Math.max(margin, gx - excess);
        gy = Math.max(margin, gy - excess);
    }

    return { gx, gy, gz: 0 };
}

/**
 * Computes painter's algorithm depth key. Higher values render closer to the viewer.
 */
export function computeIsoDepth(pos: IsoPoint): number {
    return pos.gx + pos.gy + pos.gz * 0.01;
}

/**
 * Returns the camera bounds (in unzoomed world pixels) aligned to the clipped front-glass room.
 */
export function getIsoCameraBounds(
    viewportW: number,
    viewportH: number,
    zoom: number = ISO_STAGE.DEFAULT_ZOOM,
): { minX: number; maxX: number; minY: number; maxY: number } {
    const hw = ISO_STAGE.TILE_HALF_W;
    const hh = ISO_STAGE.TILE_HALF_H;

    const leftEdgeWorldX = -ISO_STAGE.GRID_D * hw;
    const rightEdgeWorldX = ISO_STAGE.GRID_W * hw;
    const topWallWorldY = -ISO_STAGE.WALL_HEIGHT * hh * 2;
    const frontGlassWorldY = ISO_STAGE.FRONT_GLASS_SUM * hh + 16;

    const halfViewW = (viewportW * 0.5) / zoom;
    const halfViewH = (viewportH * 0.5) / zoom;

    const minX = Math.min(0, leftEdgeWorldX + halfViewW * 0.72);
    const maxX = Math.max(0, rightEdgeWorldX - halfViewW * 0.72);
    const midY = (topWallWorldY + frontGlassWorldY) * 0.5;
    const minY = Math.min(topWallWorldY + halfViewH * 0.85, midY);
    const maxY = Math.max(frontGlassWorldY - halfViewH * 0.85, midY);

    return { minX, maxX, minY, maxY };
}

/**
 * Converts local isometric grid offsets (dgx, dgy, dgz) to unzoomed canvas pixels.
 */
export function isoLocal(dgx: number, dgy: number, dgz = 0): ScreenPoint {
    return {
        x: (dgx - dgy) * ISO_STAGE.TILE_HALF_W,
        y: (dgx + dgy) * ISO_STAGE.TILE_HALF_H - dgz * ISO_STAGE.TILE_HALF_H * 2,
    };
}
