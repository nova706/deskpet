import { ISO_STAGE } from "./IsoProjection";

export interface IsoBoxColors {
    readonly top: string;
    readonly left: string;
    readonly right: string;
    readonly stroke?: string;
    readonly strokeWidth?: number;
}

/**
 * Draws a true 2:1 isometric prism centered at bottom-center (0, 0) in unzoomed world pixels.
 * spanX extends along +gx (down-right), spanY extends along +gy (down-left), heightZ extends straight up.
 */
export function drawIsoBox(
    ctx: CanvasRenderingContext2D,
    spanX: number,
    spanY: number,
    heightZ: number,
    colors: IsoBoxColors,
): void {
    const hw = ISO_STAGE.TILE_HALF_W;
    const hh = ISO_STAGE.TILE_HALF_H;
    const hPx = heightZ * hh * 2;

    const hx = spanX * 0.5;
    const hy = spanY * 0.5;

    const iso = (gx: number, gy: number, zPx: number) => ({
        x: (gx - gy) * hw,
        y: (gx + gy) * hh - zPx,
    });

    // Bottom & top 4 corners
    const bBack = iso(-hx, -hy, 0);
    const bRight = iso(hx, -hy, 0);
    const bFront = iso(hx, hy, 0);
    const bLeft = iso(-hx, hy, 0);

    const tBack = iso(-hx, -hy, hPx);
    const tRight = iso(hx, -hy, hPx);
    const tFront = iso(hx, hy, hPx);
    const tLeft = iso(-hx, hy, hPx);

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

    // Keep unused variable referenced cleanly
    void bBack;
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
    const hw = ISO_STAGE.TILE_HALF_W;
    const hh = ISO_STAGE.TILE_HALF_H;
    const hx = spanX * 0.5;
    const hy = spanY * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo((-hx - -hy) * hw, (-hx + -hy) * hh);
    ctx.lineTo((hx - -hy) * hw, (hx + -hy) * hh);
    ctx.lineTo((hx - hy) * hw, (hx + hy) * hh);
    ctx.lineTo((-hx - hy) * hw, (-hx + hy) * hh);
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
    const hw = ISO_STAGE.TILE_HALF_W;
    const hh = ISO_STAGE.TILE_HALF_H;
    const zPx = hh * 2;

    const pt = (u: number, gz: number) =>
        face === "LEFT"
            ? { x: (u - planeOffset) * hw, y: (u + planeOffset) * hh - gz * zPx }
            : { x: (planeOffset - u) * hw, y: (planeOffset + u) * hh - gz * zPx };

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
