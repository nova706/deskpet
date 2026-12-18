import type { EngineSnapshot } from "../contracts/EngineSnapshot";
import type { HabitatProp, PropRenderContext } from "../contracts/HabitatProp";
import type { ExteriorScenePainter, HabitatEnvironmentMode, HabitatThemePalette } from "../contracts/HabitatTheme";
import { Trigger } from "../contracts/Trigger";
import { HabitatAtmospherePainter } from "./HabitatAtmospherePainter";
import { HabitatPropPainter } from "./HabitatPropPainter";
import { computeIsoDepth, ISO_STAGE, isoToScreen, type ScreenPoint } from "./IsoProjection";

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

export interface StagePassOptions {
    readonly width: number;
    readonly height: number;
    readonly snapshot: EngineSnapshot;
    readonly activeProp?: HabitatProp;
    readonly isPropDocked?: boolean;
    readonly petAccentColor: string;
    readonly petShadowRadius: number;
    readonly audioLevel?: number;
    readonly timeOfDay?: number;
}

interface GlassRipple {
    x: number;
    y: number;
    age: number;
    maxAge: number;
    isKnock: boolean;
}

export class HabitatStageRenderer {
    private readonly atmospherePainter = new HabitatAtmospherePainter();
    private readonly ripples: GlassRipple[] = [];
    private shellCacheCanvas: HTMLCanvasElement | null = null;
    private shellCacheKey = "";

    constructor(
        private readonly propPainter: HabitatPropPainter,
        private readonly theme: HabitatThemePalette,
        private readonly environmentMode: HabitatEnvironmentMode,
        private readonly exteriorPainter: ExteriorScenePainter<CanvasRenderingContext2D>,
        private readonly customShellDraw?: HabitatShellDrawFn,
    ) { }

    spawnTapRipple(screenX: number, screenY: number, isKnock = false): void {
        this.ripples.push({
            x: screenX,
            y: screenY,
            age: 0,
            maxAge: isKnock ? 0.85 : 0.45,
            isKnock,
        });
    }

    update(dtSec: number, snapshot?: EngineSnapshot): void {
        this.atmospherePainter.update(dtSec);
        this.propPainter.update(dtSec);

        if (snapshot) {
            if (snapshot.firedTrigger === Trigger.GLASS_KNOCK) {
                this.spawnTapRipple(snapshot.touch.x, snapshot.touch.y, true);
            } else if (
                snapshot.firedTrigger === Trigger.NUDGE &&
                snapshot.triggerPayload?.x !== undefined
            ) {
                this.spawnTapRipple(snapshot.touch.x, snapshot.touch.y, false);
            }
        }

        for (let i = this.ripples.length - 1; i >= 0; i--) {
            this.ripples[i].age += dtSec;
            if (this.ripples[i].age >= this.ripples[i].maxAge) {
                this.ripples.splice(i, 1);
            }
        }
    }

    clearBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number): void {
        ctx.fillStyle = this.theme.backdropFill;
        ctx.fillRect(0, 0, width, height);
    }

    buildPropContext(opts: StagePassOptions): PropRenderContext {
        const { width, height, snapshot, activeProp, audioLevel = 0.15 } = opts;
        const hab = snapshot.habitat;
        const now = new Date();
        const liveHour = now.getHours() + now.getMinutes() / 60;

        return {
            width,
            height,
            cameraX: hab.cameraX,
            cameraY: hab.cameraY,
            zoom: hab.zoom,
            activeProp,
            isPropDocked: opts.isPropDocked,
            activity: snapshot.activity.type,
            isCharging: snapshot.charging,
            audioLevel,
            audioBands: snapshot.audioBands,
            timeOfDay: opts.timeOfDay ?? liveHour,
            snapshot,
        };
    }

    renderBackdropPass(ctx: CanvasRenderingContext2D, opts: StagePassOptions, alpha = 1): void {
        const { width, height, snapshot, petAccentColor, petShadowRadius } = opts;
        const hab = snapshot.habitat;
        const petPos = { x: hab.gx, y: hab.gy, z: hab.gz };
        const petDepth = computeIsoDepth(petPos);
        const propCtx = this.buildPropContext(opts);

        ctx.save();
        ctx.globalAlpha = alpha;

        if (this.environmentMode === "EXTERIOR") {
            const tod = this.exteriorPainter.resolveTheme(propCtx.timeOfDay);
            this.exteriorPainter.draw(ctx, performance.now() * 0.001, propCtx, tod);
        }

        this.drawShell(ctx, width, height, hab.cameraX, hab.cameraY, hab.zoom);
        this.atmospherePainter.drawFloorBounceLights(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            petPos,
            petAccentColor,
            this.propPainter.collectLightSources(propCtx),
        );
        this.atmospherePainter.drawFloorLightShafts(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            this.propPainter.collectFloorLightShafts(propCtx),
            propCtx.timeOfDay
        );

        this.propPainter.drawBehindPet(ctx, propCtx, petDepth);
        this.atmospherePainter.drawDustMotes(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            petDepth,
            false,
            petAccentColor,
        );

        this.drawFloorContactShadow(
            ctx,
            width,
            height,
            hab.gx,
            hab.gy,
            hab.gz,
            petShadowRadius,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
        );

        ctx.restore();
    }

    renderForegroundPass(ctx: CanvasRenderingContext2D, opts: StagePassOptions): void {
        const { width, height, snapshot, petAccentColor } = opts;
        const hab = snapshot.habitat;
        const petDepth = computeIsoDepth({ x: hab.gx, y: hab.gy, z: hab.gz });
        const propCtx = this.buildPropContext(opts);

        this.propPainter.drawInFrontOfPet(ctx, propCtx, petDepth);
        this.propPainter.drawActiveOverlays(ctx, propCtx);
        this.atmospherePainter.drawDustMotes(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            petDepth,
            true,
            petAccentColor,
        );
        this.drawGlassRipples(ctx);
        this.drawHud(ctx, width, snapshot);
    }

    private drawShell(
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
            if (!this.shellCacheCanvas) {
                this.shellCacheCanvas = document.createElement("canvas");
            }
            if (this.shellCacheCanvas.width !== width || this.shellCacheCanvas.height !== height) {
                this.shellCacheCanvas.width = width;
                this.shellCacheCanvas.height = height;
                this.shellCacheKey = "";
            }
            if (this.shellCacheKey !== key) {
                const cctx = this.shellCacheCanvas.getContext("2d");
                if (cctx) {
                    cctx.clearRect(0, 0, width, height);
                    const geo = this.buildGeometry(width, height, qCamX, qCamY, qZoom);
                    if (this.customShellDraw) {
                        this.customShellDraw(cctx, geo, this.theme);
                    } else {
                        this.drawDefaultShell(cctx, geo);
                    }
                    this.shellCacheKey = key;
                }
            }
            ctx.drawImage(this.shellCacheCanvas, 0, 0);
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

        const project = (x: number, y: number, z: number): ScreenPoint =>
            isoToScreen({ x, y, z }, width, height, cameraX, cameraY, zoom);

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
    
    private drawGlassRipples(ctx: CanvasRenderingContext2D): void {
        for (const r of this.ripples) {
            const p = r.age / r.maxAge;
            const rings = r.isKnock ? [0, 0.22, 0.44] : [0, 0, 0];
            
            for (const delay of rings) {
                const localP = (p - delay) / (1 - delay);
                if (localP <= 0 || localP >= 1) continue;
                const radius = (r.isKnock ? 46 : 26) * Math.sin(localP * (Math.PI / 2));
                const alpha = (1 - localP) * (r.isKnock ? 0.5 : 0.28);

                ctx.save();
                ctx.strokeStyle = `rgba(180, 235, 255, ${ alpha })`;
                ctx.lineWidth = r.isKnock ? 1.8 : 1.25;
                ctx.beginPath();
                ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    private drawFloorContactShadow(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        x: number,
        y: number,
        z: number,
        radius: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
    ): void {

        const floorPt = isoToScreen({ x, y, z: 0 }, width, height, cameraX, cameraY, zoom);
        const heightFactor = Math.max(0.32, 1 - z * 0.28);
        const rx = radius * 1.05 * heightFactor;
        const ry = rx * 0.5;
        const alpha = 0.42 * heightFactor;
        const grad = ctx.createRadialGradient(floorPt.x, floorPt.y, 2, floorPt.x, floorPt.y, rx);

        grad.addColorStop(0, `rgba(0, 0, 0, ${ alpha })`);
        grad.addColorStop(0.65, `rgba(0, 0, 0, ${ alpha * 0.4})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.save();
        ctx.translate(floorPt.x, floorPt.y);
        ctx.scale(1, ry / Math.max(1, rx));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    private drawHud(ctx: CanvasRenderingContext2D, width: number, snapshot: EngineSnapshot): void {

        if (snapshot.lowBattery || snapshot.charging) {
            ctx.font = "12px monospace";
            ctx.textAlign = "right";
            ctx.fillStyle = snapshot.charging ? "#8cff9a" : "#ff5c5c";
            const pct = Math.round(snapshot.battery * 100);
            ctx.fillText(`${ snapshot.charging ? "⚡" : "" }${ pct } %`, width - 16, 24);
        }

        if (snapshot.wantsToPlay) {
            const pulse = 0.55 + Math.sin(performance.now() * 0.007) * 0.45;
            ctx.save();
            ctx.globalAlpha = pulse;
            ctx.fillStyle = "#ffe047";
            ctx.font = "bold 13px monospace";
            ctx.textAlign = "center";
            ctx.fillText("★ TAP TO PLAY! ★", width / 2, 30);
            ctx.restore();
        }
    }
}
