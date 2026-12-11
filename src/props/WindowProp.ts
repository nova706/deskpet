import {
    BaseHabitatProp,
    PROP_PALETTE,
    type AtmosphereLightSource,
    type FloorLightShaft,
    type IsoPlacement,
    type PropInteractionView,
    type PropRenderContext,
} from "../core/contracts/HabitatProp";
import { drawSvgLayers, getCompiledPath, type SvgPathLayer } from "../core/habitat/SvgPathRenderer";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import { CyberCityExteriorPainter, type ExteriorScenePainter } from "./CyberCityExteriorPainter";

const WINDOW_VIEWBOX = { w: 840, h: 340 } as const;

const WINDOW_FRAME_LAYERS: readonly SvgPathLayer[] = [
    {
        d: "M 18 6 H 822 L 836 20 V 320 L 822 334 H 18 L 4 320 V 20 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2.5,
    },
    {
        d: "M 28 18 H 262 L 274 30 V 310 L 262 322 H 28 L 16 310 V 30 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2,
    },
    {
        d: "M 304 14 H 536 L 550 28 V 312 L 536 326 H 304 L 290 312 V 28 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2,
    },
    {
        d: "M 578 18 H 812 L 824 30 V 310 L 812 322 H 578 L 566 310 V 30 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2,
    },
    {
        d: "M 279 22 H 285 V 318 H 279 Z M 555 22 H 561 V 318 H 555 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
    },
];

const COMBINED_GLASS_CLIP =
    "M 34 26 H 256 L 266 36 V 304 L 256 314 H 34 L 24 304 V 36 Z " +
    "M 310 22 H 530 L 542 34 V 306 L 530 318 H 310 L 298 306 V 34 Z " +
    "M 584 26 H 806 L 816 36 V 304 L 806 314 H 584 L 574 304 V 36 Z";

const GLASS_GLARE_PATH =
    "M 56 26 H 118 L 76 314 H 30 Z " +
    "M 336 22 H 406 L 362 318 H 308 Z " +
    "M 608 26 H 670 L 628 314 H 582 Z";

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

    /**
     * Emits 3 isometric floor light shafts projected from the window panes onto the floor
     * (rendered in HabitatAtmospherePainter underneath all props & pets).
     */
    getFloorLightShafts(_timeSec: number, renderCtx: PropRenderContext): readonly FloorLightShaft[] {
        const tod = this.exteriorPainter.resolveTheme(renderCtx.timeOfDay);
        const alpha = Math.min(0.42, tod.beamAlpha + this.tapFlash * 0.14);
        const sunSkewGx = Math.cos(((renderCtx.timeOfDay - 12) / 12) * Math.PI) * 0.42;

        // Window spans ~5.5 tiles centered at this.gx along the gy = 0 wall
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
        ctx.transform(1, 0.5, 0, 1, 0, 0);

        this.drawFrame(ctx, targetW, targetH);
        this.drawExteriorThroughGlass(ctx, targetW, targetH, timeSec, renderCtx, tod);
        this.drawGlassRim(ctx, targetW, targetH, isFocused);

        ctx.restore();
    }

    private drawFrame(ctx: CanvasRenderingContext2D, targetW: number, targetH: number): void {
        drawSvgLayers(
            ctx,
            WINDOW_FRAME_LAYERS,
            WINDOW_VIEWBOX.w,
            WINDOW_VIEWBOX.h,
            targetW,
            targetH,
            0.5,
            0.5,
        );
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
        ctx.clip(getCompiledPath(COMBINED_GLASS_CLIP));

        this.exteriorPainter.draw(ctx, WINDOW_VIEWBOX.w, WINDOW_VIEWBOX.h, timeSec, renderCtx, tod);

        // Glass reflection sheen
        ctx.fillStyle = `rgba(255, 255, 255, ${0.04 + this.tapFlash * 0.08})`;
        ctx.fill(getCompiledPath(GLASS_GLARE_PATH));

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
        ctx.strokeStyle = activeHighlight ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.42)";
        ctx.lineWidth = isFocused ? 2.4 : 1.8 + this.tapFlash * 1.4;
        ctx.stroke(getCompiledPath(COMBINED_GLASS_CLIP));

        ctx.restore();
    }
}
