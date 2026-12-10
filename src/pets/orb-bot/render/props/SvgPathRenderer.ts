export interface SvgPathLayer {
    /** Standard SVG path data string (M, L, H, V, C, Q, Z) */
    readonly d: string;
    readonly fill?: string;
    readonly stroke?: string;
    readonly strokeWidth?: number;
    readonly glowColor?: string;
    readonly glowBlur?: number;
    readonly opacity?: number;
}

const compiledPaths = new Map<string, Path2D>();

export function getCompiledPath(d: string): Path2D {
    let path = compiledPaths.get(d);
    if (!path) {
        path = new Path2D(d);
        compiledPaths.set(d, path);
    }
    return path;
}

/**
 * Draws an array of SVG path layers inside a local viewBox (e.g. 120x200)
 * anchored at bottom-center (0, 0) in logical prop units.
 */
export function drawSvgLayers(
    ctx: CanvasRenderingContext2D,
    layers: readonly SvgPathLayer[],
    viewBoxWidth: number,
    viewBoxHeight: number,
    targetWidth: number,
    targetHeight: number,
    anchorX = 0.5,
    anchorY = 1.0,
): void {
    const scaleX = targetWidth / viewBoxWidth;
    const scaleY = targetHeight / viewBoxHeight;

    ctx.save();
    ctx.translate(-targetWidth * anchorX, -targetHeight * anchorY);
    ctx.scale(scaleX, scaleY);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    for (const layer of layers) {
        const path = getCompiledPath(layer.d);
        ctx.save();
        if (layer.opacity !== undefined) {
            ctx.globalAlpha *= layer.opacity;
        }
        if (layer.glowColor) {
            ctx.shadowColor = layer.glowColor;
            ctx.shadowBlur = layer.glowBlur ?? 8;
        }
        if (layer.fill) {
            ctx.fillStyle = layer.fill;
            ctx.fill(path);
        }
        if (layer.stroke) {
            ctx.strokeStyle = layer.stroke;
            ctx.lineWidth = layer.strokeWidth ?? 1.5;
            ctx.stroke(path);
        }
        ctx.restore();
    }

    ctx.restore();
}
