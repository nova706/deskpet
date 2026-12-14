import {
    BaseHabitatProp,
    PROP_PALETTE,
    type AtmosphereLightSource,
    type FloorLightShaft,
    type IsoPlacement,
    type PropInteractionView,
    type PropRenderContext,
} from "../core/contracts/HabitatProp";
import { applyWallShear } from "../core/habitat/IsoCanvasHelper";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import { CyberCityExteriorPainter, type ExteriorScenePainter } from "./CyberCityExteriorPainter";

const WINDOW_VIEWBOX = { w: 840, h: 340 } as const;

interface ChamferBox {
    readonly x0: number;
    readonly y0: number;
    readonly x1: number;
    readonly y1: number;
    readonly cut: number;
}

const OUTER_FRAME: ChamferBox = { x0: 4, y0: 6, x1: 836, y1: 334, cut: 14 };

const PANE_BEZELS: readonly ChamferBox[] = [
    { x0: 16, y0: 18, x1: 274, y1: 322, cut: 12 },
    { x0: 290, y0: 14, x1: 550, y1: 326, cut: 14 },
    { x0: 566, y0: 18, x1: 824, y1: 322, cut: 12 },
];

const GLASS_PANES: readonly ChamferBox[] = [
    { x0: 24, y0: 26, x1: 266, y1: 314, cut: 10 },
    { x0: 298, y0: 22, x1: 542, y1: 318, cut: 12 },
    { x0: 574, y0: 26, x1: 816, y1: 314, cut: 10 },
];

const GLASS_GLARE_QUADS: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
    [56, 26, 118, 76, 314, 30],
    [336, 22, 406, 362, 318, 308],
    [608, 26, 670, 628, 314, 582]
];

function traceChamferRect(ctx: CanvasRenderingContext2D, b: ChamferBox): void {
    const { x0, y0, x1, y1, cut: c } = b;
    ctx.moveTo(x0 + c, y0);
    ctx.lineTo(x1 - c, y0);
    ctx.lineTo(x1, y0 + c);
    ctx.lineTo(x1, y1 - c);
    ctx.lineTo(x1 - c, y1);
    ctx.lineTo(x0 + c, y1);
    ctx.lineTo(x0, y1 - c);
    ctx.lineTo(x0, y0 + c);
    ctx.closePath();
}

function traceAllGlassPanes(ctx: CanvasRenderingContext2D): void {
    ctx.beginPath();
    for (const pane of GLASS_PANES) {
        traceChamferRect(ctx, pane);
    }
}

export class WindowProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 4.4, spanY: 0.25, heightZ: 2.15 };
    private tapFlash = 0;

    constructor(
        placement: IsoPlacement,
        private readonly exteriorPainter: ExteriorScenePainter = new CyberCityExteriorPainter(),
    ) {
        super({
            inspectOffset: { dgx: 0, dgy: 1.25, dgz: -0.75 },
            useOffset: { dgx: 0, dgy: 1.15, dgz: -0.75 },
            ...placement,
        });
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        const gazeDrift = Math.sin(ctx.phase * 0.9) * 0.16;
        ctx.lookAt(ctx.baseYaw + gazeDrift, Math.cos(ctx.phase * 0.7) * 0.06);

        return {
            bounceY: Math.sin(ctx.phase * 1.8) * 1.8,
            roll: Math.sin(ctx.phase * 1.1) * 0.04,
            breathScale: 0,
            squash: 0,
            eyeOverride: ctx.mode === "VERIFY" ? "CURIOUS" : null,
            particleToSpawn: null,
        };
    }

    getLightSource(_timeSec: number, _isFocused: boolean, renderCtx: PropRenderContext): AtmosphereLightSource {
        const tod = this.exteriorPainter.resolveTheme(renderCtx.timeOfDay);
        return {
            gx: this.gx,
            gy: this.gy + 1.4,
            gz: 0,
            color: tod.floorPoolColor,
            radius: 195,
            intensity: tod.floorPoolIntensity + this.tapFlash * 0.4,
        };
    }

    getFloorLightShafts(_timeSec: number, renderCtx: PropRenderContext): readonly FloorLightShaft[] {
        const tod = this.exteriorPainter.resolveTheme(renderCtx.timeOfDay);
        const alpha = Math.min(0.42, tod.beamAlpha + this.tapFlash * 0.14);
        const sunSkewGx = Math.cos(((renderCtx.timeOfDay - 12) / 12) * Math.PI) * 0.42;

        const halfSpan = 2.65;
        const paneIntervals: ReadonlyArray<readonly [number, number]> = [
            [-0.92, -0.36],
            [-0.26, 0.26],
            [0.36, 0.92],
        ];

        return paneIntervals.map(([u0, u1], idx) => ({
            startA: { gx: this.gx + u0 * halfSpan, gy: 0.08 },
            startB: { gx: this.gx + u1 * halfSpan, gy: 0.08 },
            deltaGx: sunSkewGx,
            deltaGy: 4.3,
            color: idx === 1 ? tod.beamSecondary : tod.beamPrimary,
            alpha,
        }));
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);
        const tod = this.exteriorPainter.resolveTheme(renderCtx.timeOfDay);
        const targetW = 286;
        const targetH = 128;

        ctx.save();
        applyWallShear(ctx, "LEFT");

        this.drawFrame(ctx, targetW, targetH);
        this.drawExteriorThroughGlass(ctx, targetW, targetH, timeSec, renderCtx, tod);
        this.drawGlassRim(ctx, targetW, targetH, isFocused);

        ctx.restore();
    }

    private drawFrame(ctx: CanvasRenderingContext2D, targetW: number, targetH: number): void {
        ctx.save();
        ctx.translate(-targetW * 0.5, -targetH * 0.5);
        ctx.scale(targetW / WINDOW_VIEWBOX.w, targetH / WINDOW_VIEWBOX.h);
        ctx.lineJoin = "round";
        ctx.lineCap = "round";

        // Outer bulkhead frame
        ctx.beginPath();
        traceChamferRect(ctx, OUTER_FRAME);
        ctx.fillStyle = PROP_PALETTE.BODY_DARK;
        ctx.fill();
        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Three recessed pane bezels
        ctx.beginPath();
        for (const bezel of PANE_BEZELS) {
            traceChamferRect(ctx, bezel);
        }
        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.fill();
        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Vertical mullion dividers
        ctx.fillStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.fillRect(279, 22, 6, 296);
        ctx.fillRect(555, 22, 6, 296);

        ctx.restore();
    }

    private drawExteriorThroughGlass(
        ctx: CanvasRenderingContext2D,
        targetW: number,
        targetH: number,
        timeSec: number,
        renderCtx: PropRenderContext,
        tod: ReturnType<ExteriorScenePainter["resolveTheme"]>,
    ): void {
        ctx.save();
        ctx.translate(-targetW * 0.5, -targetH * 0.5);
        ctx.scale(targetW / WINDOW_VIEWBOX.w, targetH / WINDOW_VIEWBOX.h);

        traceAllGlassPanes(ctx);
        ctx.clip();

        this.exteriorPainter.draw(ctx, WINDOW_VIEWBOX.w, WINDOW_VIEWBOX.h, timeSec, renderCtx, tod);

        // Glass reflection sheen
        ctx.beginPath();
        for (const [xTopL, yTop, xTopR, xBotR, yBot, xBotL] of GLASS_GLARE_QUADS) {
            ctx.moveTo(xTopL, yTop);
            ctx.lineTo(xTopR, yTop);
            ctx.lineTo(xBotR, yBot);
            ctx.lineTo(xBotL, yBot);
            ctx.closePath();
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${0.04 + this.tapFlash * 0.08})`;
        ctx.fill();

        ctx.restore();
    }

    private drawGlassRim(
        ctx: CanvasRenderingContext2D,
        targetW: number,
        targetH: number,
        isFocused: boolean,
    ): void {
        ctx.save();
        ctx.translate(-targetW * 0.5, -targetH * 0.5);
        ctx.scale(targetW / WINDOW_VIEWBOX.w, targetH / WINDOW_VIEWBOX.h);

        const activeHighlight = isFocused || this.tapFlash > 0.05;
        traceAllGlassPanes(ctx);
        ctx.strokeStyle = activeHighlight ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.42)";
        ctx.lineWidth = isFocused ? 2.4 : 1.8 + this.tapFlash * 1.4;
        ctx.stroke();

        ctx.restore();
    }
}
