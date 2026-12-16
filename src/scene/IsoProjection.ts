import type { Vec3 } from "../contracts/Grid3D";
import { GRID_DIM, GRID_FRONT_GLASS_SUM } from "../engine/HabitatGrid";

export interface ScreenPoint {
    readonly x: number;
    readonly y: number;
}

export interface CameraBounds {
    readonly minX: number;
    readonly maxX: number;
    readonly minY: number;
    readonly maxY: number;
}

export const ISO_STAGE = {
    GRID_W: GRID_DIM,
    GRID_D: GRID_DIM,
    WALL_HEIGHT: GRID_DIM,
    FRONT_GLASS_SUM: GRID_FRONT_GLASS_SUM,
    /** Exact 2:1 integer pixel dimensions per 1x1x1 block on the 12x12x12 grid */
    TILE_HALF_W: 30,
    TILE_HALF_H: 15,
    BLOCK_Z_PX: 16,
    DEFAULT_ZOOM: 1.5,
    CAMERA_PADDING_X: 12,
    CAMERA_PADDING_Y: 16,
} as const;

export function isoLocal(dx: number, dy: number, dz = 0): ScreenPoint {
    return {
        x: (dx - dy) * ISO_STAGE.TILE_HALF_W,
        y: (dx + dy) * ISO_STAGE.TILE_HALF_H - dz * ISO_STAGE.BLOCK_Z_PX,
    };
}

export function isoToScreen(
    pt: Vec3,
    viewportW: number,
    viewportH: number,
    cameraX: number,
    cameraY: number,
    zoom: number = ISO_STAGE.DEFAULT_ZOOM,
): ScreenPoint {
    const local = isoLocal(pt.x, pt.y, pt.z);
    return {
        x: viewportW * 0.5 + (local.x - cameraX) * zoom,
        y: viewportH * 0.5 + (local.y - cameraY) * zoom,
    };
}

export function computeIsoDepth(pt: Vec3): number {
    return pt.x + pt.y + pt.z * 0.03;
}

export function getIsoCameraBounds(
    viewportW: number,
    viewportH: number,
    zoom: number = ISO_STAGE.DEFAULT_ZOOM,
): CameraBounds {
    const worldHalfW = ISO_STAGE.GRID_W * ISO_STAGE.TILE_HALF_W;
    const worldBottomY = ISO_STAGE.FRONT_GLASS_SUM * ISO_STAGE.TILE_HALF_H + 22;
    const worldTopY = -ISO_STAGE.WALL_HEIGHT * ISO_STAGE.BLOCK_Z_PX - 18;

    const viewHalfW = viewportW / (2 * zoom);
    const viewHalfH = viewportH / (2 * zoom);

    const maxPanX = Math.max(0, worldHalfW + ISO_STAGE.CAMERA_PADDING_X - viewHalfW);
    const minY = worldTopY - ISO_STAGE.CAMERA_PADDING_Y + viewHalfH;
    const maxY = worldBottomY + ISO_STAGE.CAMERA_PADDING_Y - viewHalfH;

    return {
        minX: -maxPanX,
        maxX: maxPanX,
        minY: Math.min(minY, (minY + maxY) * 0.5),
        maxY: Math.max(maxY, (minY + maxY) * 0.5),
    };
}

export function screenTapToFloorPoint(
    screenX: number,
    screenY: number,
    viewportW: number,
    viewportH: number,
    cameraX: number,
    cameraY: number,
    margin = 1.0,
    zoom: number = ISO_STAGE.DEFAULT_ZOOM,
): Vec3 {
    const worldX = (screenX - viewportW * 0.5) / zoom + cameraX;
    const worldY = (screenY - viewportH * 0.5) / zoom + cameraY;

    const sum = worldY / ISO_STAGE.TILE_HALF_H;
    const diff = worldX / ISO_STAGE.TILE_HALF_W;

    let x = Math.max(margin, Math.min(ISO_STAGE.GRID_W - margin, (sum + diff) * 0.5));
    let y = Math.max(margin, Math.min(ISO_STAGE.GRID_D - margin, (sum - diff) * 0.5));

    const maxSum = ISO_STAGE.FRONT_GLASS_SUM - 0.8;
    if (x + y > maxSum) {
        const excess = (x + y - maxSum) * 0.5;
        x = Math.max(margin, x - excess);
        y = Math.max(margin, y - excess);
    }

    return { x, y, z: 0 };
}
