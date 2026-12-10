import { CoreActivity } from "../core/contracts/Activity";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type HabitatProp,
    type PropInteractionContext,
    type PropRenderContext,
} from "../pets/orb-bot/render/props/HabitatProp";
import { drawSvgLayers, getCompiledPath, type SvgPathLayer } from "../core/habitat/SvgPathRenderer";

const ALCOVE_VIEWBOX = { w: 136, h: 176 } as const;

const BACK_ALCOVE_LAYERS: readonly SvgPathLayer[] = [
    // Outer chamfered bulkhead frame flush against the back wall
    {
        d: "M 22 6 H 114 L 130 22 V 154 L 114 170 H 22 L 6 154 V 22 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2,
    },
    // Deep recessed dark stasis chamber
    {
        d: "M 28 16 H 108 L 120 28 V 148 L 108 160 H 28 L 16 148 V 28 Z",
        fill: "#080d1a",
        stroke: "#273759",
        strokeWidth: 1.6,
    },
    // Upper & lower magnetic inductor plates inside alcove
    {
        d: "M 36 18 H 100 V 28 H 36 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
    },
    {
        d: "M 36 148 H 100 V 158 H 36 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
    },
    // Vertical magnetic field coils along back of alcove
    {
        d: "M 48 32 V 144 M 68 32 V 144 M 88 32 V 144",
        stroke: "rgba(139, 92, 246, 0.28)",
        strokeWidth: 2,
    },
];

const ALCOVE_RIM_PATH = "M 28 16 H 108 L 120 28 V 148 L 108 160 H 28 L 16 148 V 28 Z";

export class BedProp implements HabitatProp {
    public readonly bounds = { w: 136, h: 176, anchorX: 0.5, anchorY: 0.5 };
    private particleTimer = 1.6;
    private tapFlash = 0;

    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) { }

    onTap(): void {
        this.tapFlash = 1.0;
    }

    getLightSource(_timeSec: number, isFocused: boolean, renderCtx: PropRenderContext): AtmosphereLightSource {
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        return {
            x: this.x,
            y: 1.0,
            z: this.z + 0.14,
            color: PROP_PALETTE.VIOLET,
            radius: 95,
            intensity: (isSleeping || isFocused ? 0.85 : 0.35) + this.tapFlash * 0.65,
        };
    }

    enterInteraction(): void {
        this.particleTimer = 1.6;
    }

    updateInteraction(ctx: PropInteractionContext): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.9;
            particleToSpawn = { symbol: "✦", color: "#8b5cf6" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.0) * 2.2,
            roll: Math.sin(ctx.phase * 1.3) * 0.05,
            breathScale: Math.sin(ctx.phase * 2.0) * 0.02,
            squash: 0,
            eyeOverride: "LOVE_SQUINT",
            particleToSpawn,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const w = 136;
        const h = 176;
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        this.tapFlash = Math.max(0, this.tapFlash - 0.045);

        drawSvgLayers(ctx, BACK_ALCOVE_LAYERS, ALCOVE_VIEWBOX.w, ALCOVE_VIEWBOX.h, w, h, 0.5, 0.5);

        // Soft violet stasis glow inside the recessed alcove
        const basePulse = isSleeping || isFocused ? 0.36 + 0.14 * Math.sin(timeSec * 2.4) : 0.12;
        const glowAlpha = Math.min(0.85, basePulse + this.tapFlash * 0.45);
        const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 66);
        halo.addColorStop(0, `rgba(139, 92, 246, ${glowAlpha})`);
        halo.addColorStop(1, "rgba(139, 92, 246, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, 66, 0, Math.PI * 2);
        ctx.fill();

        // Glowing rim highlight when focused or tapped
        if (isFocused || isSleeping || this.tapFlash > 0.02) {
            ctx.save();
            ctx.translate(-w * 0.5, -h * 0.5);
            ctx.strokeStyle = PROP_PALETTE.VIOLET;
            ctx.lineWidth = 2 + this.tapFlash * 2;
            ctx.shadowColor = PROP_PALETTE.VIOLET;
            ctx.shadowBlur = 8 + this.tapFlash * 10;
            ctx.stroke(getCompiledPath(ALCOVE_RIM_PATH));
            ctx.restore();
        }
    }

    drawActiveOverlay(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        const pulse = isSleeping || isFocused ? 0.72 + 0.22 * Math.sin(timeSec * 2.4) : 0.25;

        // Subtle horizontal violet containment waves across the alcove opening
        ctx.strokeStyle = `rgba(139, 92, 246, ${pulse})`;
        ctx.lineWidth = 2;
        for (const offsetY of Array.of(-26, 0, 26)) {
            ctx.beginPath();
            ctx.moveTo(-36, offsetY);
            ctx.lineTo(36, offsetY);
            ctx.stroke();
        }
    }
}
