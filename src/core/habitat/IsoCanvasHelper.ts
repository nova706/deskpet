import { ISO_STAGE, isoLocal, type ScreenPoint } from "./IsoProjection";

export interface IsoBoxColors {
    readonly top: string;
    readonly left: string;
    readonly right: string;
    readonly stroke?: string;
    readonly strokeWidth?: number;
}

export interface IsoCylinderColors {
    readonly top: string;
    readonly side: string;
    readonly stroke?: string;
    readonly strokeWidth?: number;
    readonly rimColor?: string;
    readonly rimAlpha?: number;
}

export type IsoQuadUV = (u: number, v: number) => ScreenPoint;

/**
 * Translates the canvas context by a local isometric grid offset (dgx, dgy, dgz).
 */
export function translateIso(ctx: CanvasRenderingContext2D, dgx: number, dgy: number, dgz = 0): void {
    const p = isoLocal(dgx, dgy, dgz);
    ctx.translate(p.x, p.y);
}

/**
 * Applies a 2:1 isometric wall shear transform ("LEFT" = +0.5 slope, "RIGHT" = -0.5 slope).
 */
export function applyWallShear(
    ctx: CanvasRenderingContext2D,
    side: "LEFT" | "RIGHT",
    offsetX = 0,
    offsetY = 0,
): void {
    ctx.transform(1, side === "LEFT" ? 0.5 : -0.5, 0, 1, offsetX, offsetY);
}

/**
 * Draws a true 2:1 isometric prism centered at bottom-center (0, 0) in unzoomed world pixels.
 */
export function drawIsoBox(
    ctx: CanvasRenderingContext2D,
    spanX: number,
    spanY: number,
    heightZ: number,
    colors: IsoBoxColors,
): void {
    const hx = spanX * 0.5;
    const hy = spanY * 0.5;

    const bRight = isoLocal(hx, -hy, 0);
    const bFront = isoLocal(hx, hy, 0);
    const bLeft = isoLocal(-hx, hy, 0);

    const tBack = isoLocal(-hx, -hy, heightZ);
    const tRight = isoLocal(hx, -hy, heightZ);
    const tFront = isoLocal(hx, hy, heightZ);
    const tLeft = isoLocal(-hx, hy, heightZ);

    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    // Left-front visible face (+gy side)
    ctx.fillStyle = colors.left;
    ctx.beginPath();
    ctx.moveTo(tLeft.x, tLeft.y);
    ctx.lineTo(tFront.x, tFront.y);
    ctx.lineTo(bFront.x, bFront.y);
    ctx.lineTo(bLeft.x, bLeft.y);
    ctx.closePath();
    ctx.fill();
    if (colors.stroke) {
        ctx.strokeStyle = colors.stroke;
        ctx.lineWidth = colors.strokeWidth ?? 1.5;
        ctx.stroke();
    }

    // Right-front visible face (+gx side)
    ctx.fillStyle = colors.right;
    ctx.beginPath();
    ctx.moveTo(tFront.x, tFront.y);
    ctx.lineTo(tRight.x, tRight.y);
    ctx.lineTo(bRight.x, bRight.y);
    ctx.lineTo(bFront.x, bFront.y);
    ctx.closePath();
    ctx.fill();
    if (colors.stroke) {
        ctx.strokeStyle = colors.stroke;
        ctx.lineWidth = colors.strokeWidth ?? 1.5;
        ctx.stroke();
    }

    // Top face
    ctx.fillStyle = colors.top;
    ctx.beginPath();
    ctx.moveTo(tBack.x, tBack.y);
    ctx.lineTo(tRight.x, tRight.y);
    ctx.lineTo(tFront.x, tFront.y);
    ctx.lineTo(tLeft.x, tLeft.y);
    ctx.closePath();
    ctx.fill();
    if (colors.stroke) {
        ctx.strokeStyle = colors.stroke;
        ctx.lineWidth = colors.strokeWidth ?? 1.5;
        ctx.stroke();
    }

    ctx.restore();
}

/**
 * Draws a flat isometric floor diamond centered at (0, 0).
 */
export function drawIsoDiamond(
    ctx: CanvasRenderingContext2D,
    spanX: number,
    spanY: number,
    fill?: string,
    stroke?: string,
    strokeWidth = 1.5,
): void {
    const hx = spanX * 0.5;
    const hy = spanY * 0.5;
    const p0 = isoLocal(-hx, -hy, 0);
    const p1 = isoLocal(hx, -hy, 0);
    const p2 = isoLocal(hx, hy, 0);
    const p3 = isoLocal(-hx, hy, 0);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();

    if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
    }
    if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = strokeWidth;
        ctx.stroke();
    }
    ctx.restore();
}

/**
 * Draws a 2:1 isometric cylinder extending vertically from `zBottom` to `zTop` (in grid units).
 */
export function drawIsoCylinder(
    ctx: CanvasRenderingContext2D,
    radiusPx: number,
    zBottom: number,
    zTop: number,
    colors: IsoCylinderColors,
): void {
    const zPx = ISO_STAGE.TILE_HALF_H * 2;
    const rx = radiusPx;
    const ry = radiusPx * 0.5;
    const yBot = -zBottom * zPx;
    const yTop = -zTop * zPx;

    ctx.save();
    ctx.fillStyle = colors.side;
    if (colors.stroke) {
        ctx.strokeStyle = colors.stroke;
        ctx.lineWidth = colors.strokeWidth ?? 1.5;
    }

    // Side body
    ctx.beginPath();
    ctx.ellipse(0, yTop, rx, ry, 0, 0, Math.PI);
    ctx.lineTo(-rx, yBot);
    ctx.ellipse(0, yBot, rx, ry, 0, Math.PI, 0, true);
    ctx.closePath();
    ctx.fill();
    if (colors.stroke) ctx.stroke();

    // Optional front accent band
    if (colors.rimColor) {
        ctx.save();
        ctx.strokeStyle = colors.rimColor;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = colors.rimAlpha ?? 0.7;
        ctx.beginPath();
        ctx.ellipse(0, (yBot + yTop) * 0.5, rx + 0.2, ry + 0.1, 0, Math.PI * 0.14, Math.PI * 0.86);
        ctx.stroke();
        ctx.restore();
    }

    // Top cap
    ctx.fillStyle = colors.top;
    ctx.beginPath();
    ctx.ellipse(0, yTop, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    if (colors.stroke) ctx.stroke();

    ctx.restore();
}

/**
 * Draws a vertical quad spanning (gx0, gy0) -> (gx1, gy1) from zBottom to zTop,
 * optionally clipping and invoking `renderContent(uvToPx)` inside the quad.
 */
export function drawIsoVerticalQuad(
    ctx: CanvasRenderingContext2D,
    gx0: number,
    gy0: number,
    gx1: number,
    gy1: number,
    zBottom: number,
    zTop: number,
    style: { fill?: string; stroke?: string; lineWidth?: number },
    renderContent?: (pt: IsoQuadUV) => void,
): void {
    const p0 = isoLocal(gx0, gy0, zTop);
    const p1 = isoLocal(gx1, gy1, zTop);
    const p2 = isoLocal(gx1, gy1, zBottom);
    const p3 = isoLocal(gx0, gy0, zBottom);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();

    if (style.fill) {
        ctx.fillStyle = style.fill;
        ctx.fill();
    }
    if (style.stroke) {
        ctx.strokeStyle = style.stroke;
        ctx.lineWidth = style.lineWidth ?? 1.3;
        ctx.stroke();
    }
    if (renderContent) {
        ctx.clip();
        renderContent((u: number, v: number) => ({
            x: p0.x + (p1.x - p0.x) * u,
            y: p0.y + (p1.y - p0.y) * u + (p3.y - p0.y) * v,
        }));
    }
    ctx.restore();
}

/**
 * Draws a recessed architectural panel (with optional vent slats) onto a box face.
 * face: 'LEFT' (+gy face) or 'RIGHT' (+gx face).
 */
export function drawIsoFaceInset(
    ctx: CanvasRenderingContext2D,
    face: "LEFT" | "RIGHT",
    planeOffset: number,
    uMin: number,
    uMax: number,
    zMin: number,
    zMax: number,
    options: {
        fill?: string;
        stroke?: string;
        ventCount?: number;
        ventColor?: string;
    } = {},
): void {
    const pt = (u: number, gz: number) =>
        face === "LEFT" ? isoLocal(u, planeOffset, gz) : isoLocal(planeOffset, u, gz);

    const p0 = pt(uMin, zMax);
    const p1 = pt(uMax, zMax);
    const p2 = pt(uMax, zMin);
    const p3 = pt(uMin, zMin);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();

    if (options.fill) {
        ctx.fillStyle = options.fill;
        ctx.fill();
    }
    if (options.stroke) {
        ctx.strokeStyle = options.stroke;
        ctx.lineWidth = 1.1;
        ctx.stroke();
    }

    if (options.ventCount && options.ventCount > 0) {
        ctx.strokeStyle = options.ventColor ?? "#090e18";
        ctx.lineWidth = 1.4;
        for (let i = 1; i <= options.ventCount; i++) {
            const gz = zMin + ((zMax - zMin) * i) / (options.ventCount + 1);
            const vA = pt(uMin + (uMax - uMin) * 0.14, gz);
            const vB = pt(uMax - (uMax - uMin) * 0.14, gz);
            ctx.beginPath();
            ctx.moveTo(vA.x, vA.y);
            ctx.lineTo(vB.x, vB.y);
            ctx.stroke();
        }
    }
    ctx.restore();
}
