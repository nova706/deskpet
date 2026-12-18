import type { PropMount, Vec3 } from "../../contracts/Grid3D";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type FloorLightShaft,
    type PropInteractionView,
    type PropRenderContext,
} from "../../contracts/HabitatProp";
import { ExteriorScenePainter } from "../../contracts/HabitatTheme";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { applyWallShear } from "../../scene/IsoCanvasHelper";
import { isoToScreen } from "../../scene/IsoProjection";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

const WINDOW_VIEWBOX = { w: 840, h: 340 } as const;

interface ChamferBox {
    readonly x0: number;
    readonly y0: number;
    readonly x1: number;
    readonly y1: number;
    readonly cut: number;
}

interface GlareQuad {
    readonly xTopL: number;
    readonly yTop: number;
    readonly xTopR: number;
    readonly xBotR: number;
    readonly yBot: number;
    readonly xBotL: number;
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

const GLASS_GLARE_QUADS: readonly GlareQuad[] = [
    { xTopL: 56, yTop: 26, xTopR: 118, xBotR: 76, yBot: 314, xBotL: 30 },
    { xTopL: 336, yTop: 22, xTopR: 406, xBotR: 362, yBot: 318, xBotL: 308 },
    { xTopL: 608, yTop: 26, xTopR: 670, xBotR: 628, yBot: 314, xBotL: 582 },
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
    readonly size: Vec3 = { x: 0, y: 7, z: 6 };
    override readonly solid = false;
    override readonly mount: PropMount;
    private tapFlash = 0;

    constructor(
        position: Vec3,
        flipped = false,
        private readonly exteriorPainter: ExteriorScenePainter,
    ) {
        super(position, flipped);
        this.mount = this.flipped ? "WALL_LEFT" : "WALL_RIGHT";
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
        const center = this.getWorldCenter();
        return {
            x: center.x + (this.flipped ? 0 : 2.1),
            y: center.y + (this.flipped ? 2.1 : 0),
            z: 0,
            color: tod.floorPoolColor,
            radius: 195,
            intensity: tod.floorPoolIntensity + this.tapFlash * 0.4,
        };
    }

    getFloorLightShafts(_timeSec: number, renderCtx: PropRenderContext): readonly FloorLightShaft[] {
        const tod = this.exteriorPainter.resolveTheme(renderCtx.timeOfDay);
        const alpha = Math.min(0.42, tod.beamAlpha + this.tapFlash * 0.14);
        const center = this.getWorldCenter();

        const halfSpan = 3.5;
        const paneIntervals = [
            { u0: -0.92, u1: -0.36 },
            { u0: -0.26, u1: 0.26 },
            { u0: 0.36, u1: 0.92 },
        ];

        return paneIntervals.map(({ u0, u1 }) => ({
            startA: this.flipped
                ? { x: center.x + u0 * halfSpan, y: 0.12 }
                : { x: 0.12, y: center.y + u0 * halfSpan },
            startB: this.flipped
                ? { x: center.x + u1 * halfSpan, y: 0.12 }
                : { x: 0.12, y: center.y + u1 * halfSpan },
            wallSide: this.flipped ? "LEFT" : "RIGHT",
            color: tod.beamPrimary,
            secondaryColor: tod.beamSecondary,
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
        const targetW = 210;
        const targetH = 96;

        ctx.save();
        ctx.translate(0, -targetH * 0.5);
        applyWallShear(ctx, "RIGHT");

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

        ctx.beginPath();
        traceChamferRect(ctx, OUTER_FRAME);
        ctx.fillStyle = PROP_PALETTE.BODY_DARK;
        ctx.fill();
        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.beginPath();
        for (const bezel of PANE_BEZELS) {
            traceChamferRect(ctx, bezel);
        }
        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.fill();
        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.stroke();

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

        // Undo local window transform to draw the screen-space exterior behind the glass
        const proj = isoToScreen(
            this.getWorldCenter(),
            renderCtx.width,
            renderCtx.height,
            renderCtx.cameraX,
            renderCtx.cameraY,
            renderCtx.zoom,
        );
        ctx.save();
        ctx.scale(WINDOW_VIEWBOX.w / targetW, WINDOW_VIEWBOX.h / targetH);
        ctx.translate(targetW * 0.5, targetH * 0.5);
        applyWallShear(ctx, "LEFT");
        ctx.translate(0, targetH * 0.5);
        if (this.flipped) {
            ctx.scale(-1, 1);
        }
        ctx.scale(1 / renderCtx.zoom, 1 / renderCtx.zoom);
        ctx.translate(-proj.x, -proj.y);

        this.exteriorPainter.draw(ctx, timeSec, renderCtx, tod);
        ctx.restore();

        // Subtle glass glare overlay
        ctx.beginPath();
        for (const q of GLASS_GLARE_QUADS) {
            ctx.moveTo(q.xTopL, q.yTop);
            ctx.lineTo(q.xTopR, q.yTop);
            ctx.lineTo(q.xBotR, q.yBot);
            ctx.lineTo(q.xBotL, q.yBot);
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
