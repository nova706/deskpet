import type { HabitatThemePalette } from "../contracts/HabitatTheme";
import { ISO_STAGE, isoToScreen, type ScreenPoint } from "./IsoProjection";

export interface IsoRoomGeometry {
    readonly width: number;
    readonly height: number;
    readonly cameraX: number;
    readonly cameraY: number;
    readonly zoom: number;
    readonly gridW: number;
    readonly gridD: number;
    readonly wallH: number;
    readonly c00: ScreenPoint;
    readonly cW0: ScreenPoint;
    readonly c0D: ScreenPoint;
    readonly cGlassR: ScreenPoint;
    readonly cGlassL: ScreenPoint;
    readonly t00: ScreenPoint;
    readonly tW0: ScreenPoint;
    readonly t0D: ScreenPoint;
    project(gx: number, gy: number, gz: number): ScreenPoint;
}

export type HabitatShellDrawFn = (
    ctx: CanvasRenderingContext2D,
    geo: IsoRoomGeometry,
    theme: HabitatThemePalette,
) => void;

export class IsoRoomPainter {
    private cacheCanvas: HTMLCanvasElement | null = null;
    private cacheKey = "";

    constructor(
        private readonly theme: HabitatThemePalette,
        private readonly customShellDraw?: HabitatShellDrawFn,
    ) { }

    drawShell(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
    ): void {
        const qCamX = Math.round(cameraX * 4) / 4;
        const qCamY = Math.round(cameraY * 4) / 4;
        const qZoom = Math.round(zoom * 1000) / 1000;
        const key = `${width}x${height}:${qCamX},${qCamY}@${qZoom}`;

        if (typeof document !== "undefined") {
            if (!this.cacheCanvas) {
                this.cacheCanvas = document.createElement("canvas");
            }
            if (this.cacheCanvas.width !== width || this.cacheCanvas.height !== height) {
                this.cacheCanvas.width = width;
                this.cacheCanvas.height = height;
                this.cacheKey = "";
            }
            if (this.cacheKey !== key) {
                const cctx = this.cacheCanvas.getContext("2d");
                if (cctx) {
                    cctx.clearRect(0, 0, width, height);
                    const geo = this.buildGeometry(width, height, qCamX, qCamY, qZoom);
                    if (this.customShellDraw) {
                        this.customShellDraw(cctx, geo, this.theme);
                    } else {
                        this.drawDefaultShell(cctx, geo);
                    }
                    this.cacheKey = key;
                }
            }
            ctx.drawImage(this.cacheCanvas, 0, 0);
            return;
        }

        const geo = this.buildGeometry(width, height, cameraX, cameraY, zoom);
        if (this.customShellDraw) {
            this.customShellDraw(ctx, geo, this.theme);
        } else {
            this.drawDefaultShell(ctx, geo);
        }
    }

    private buildGeometry(
        width: number,
        height: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
    ): IsoRoomGeometry {
        const W = ISO_STAGE.GRID_W;
        const D = ISO_STAGE.GRID_D;
        const H = ISO_STAGE.WALL_HEIGHT;
        const S = ISO_STAGE.FRONT_GLASS_SUM;

        const project = (gx: number, gy: number, gz: number): ScreenPoint =>
            isoToScreen({ gx, gy, gz }, width, height, cameraX, cameraY, zoom);

        const cutRightGy = Math.max(0, Math.min(D, S - W));
        const cutLeftGx = Math.max(0, Math.min(W, S - D));

        return {
            width,
            height,
            cameraX,
            cameraY,
            zoom,
            gridW: W,
            gridD: D,
            wallH: H,
            c00: project(0, 0, 0),
            cW0: project(W, 0, 0),
            c0D: project(0, D, 0),
            cGlassR: project(W, cutRightGy, 0),
            cGlassL: project(cutLeftGx, D, 0),
            t00: project(0, 0, H),
            tW0: project(W, 0, H),
            t0D: project(0, D, H),
            project,
        };
    }

    private drawDefaultShell(ctx: CanvasRenderingContext2D, geo: IsoRoomGeometry): void {
        const { c00, cW0, c0D, cGlassR, cGlassL, t00, tW0, t0D, gridW, gridD, zoom, project } = geo;

        const leftWallGrad = ctx.createLinearGradient(t00.x, t00.y, cW0.x, cW0.y);
        leftWallGrad.addColorStop(0, this.theme.backWallTop);
        leftWallGrad.addColorStop(1, this.theme.backWallBottom);
        ctx.fillStyle = leftWallGrad;
        ctx.beginPath();
        ctx.moveTo(t00.x, t00.y);
        ctx.lineTo(tW0.x, tW0.y);
        ctx.lineTo(cW0.x, cW0.y);
        ctx.lineTo(c00.x, c00.y);
        ctx.closePath();
        ctx.fill();

        const rightWallGrad = ctx.createLinearGradient(t00.x, t00.y, c0D.x, c0D.y);
        rightWallGrad.addColorStop(0, this.theme.sideWallFill);
        rightWallGrad.addColorStop(1, this.theme.backWallBottom);
        ctx.fillStyle = rightWallGrad;
        ctx.beginPath();
        ctx.moveTo(t00.x, t00.y);
        ctx.lineTo(t0D.x, t0D.y);
        ctx.lineTo(c0D.x, c0D.y);
        ctx.lineTo(c00.x, c00.y);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(c00.x, c00.y);
        ctx.lineTo(cW0.x, cW0.y);
        ctx.lineTo(cGlassR.x, cGlassR.y);
        ctx.lineTo(cGlassL.x, cGlassL.y);
        ctx.lineTo(c0D.x, c0D.y);
        ctx.closePath();

        const floorGrad = ctx.createLinearGradient(c00.x, c00.y, cGlassL.x, cGlassL.y);
        floorGrad.addColorStop(0, this.theme.floorTop);
        floorGrad.addColorStop(1, this.theme.floorBottom);
        ctx.fillStyle = floorGrad;
        ctx.fill();
        ctx.clip();

        ctx.strokeStyle = this.theme.floorGridStroke;
        ctx.lineWidth = 1;
        for (let gx = 1; gx < gridW; gx++) {
            const a = project(gx, 0, 0);
            const b = project(gx, gridD, 0);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
        }
        for (let gy = 1; gy < gridD; gy++) {
            const a = project(0, gy, 0);
            const b = project(gridW, gy, 0);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
        }
        ctx.restore();

        const sillDepth = 12 * zoom;
        ctx.fillStyle = this.theme.ceilingBottom;
        ctx.beginPath();
        ctx.moveTo(cGlassL.x, cGlassL.y);
        ctx.lineTo(cGlassR.x, cGlassR.y);
        ctx.lineTo(cGlassR.x, cGlassR.y + sillDepth);
        ctx.lineTo(cGlassL.x, cGlassL.y + sillDepth);
        ctx.closePath();
        ctx.fill();
    }
}
