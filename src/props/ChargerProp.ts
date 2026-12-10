import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type HabitatProp,
    type PropInteractionContext,
    type PropRenderContext,
} from "../pets/orb-bot/render/props/HabitatProp";
import { drawSvgLayers, type SvgPathLayer } from "../core/habitat/SvgPathRenderer";

const CHARGER_VIEWBOX = { w: 148, h: 276 } as const;
const CHARGER_SCALE = 1.22;

const CHARGER_CYLINDER_LAYERS: readonly SvgPathLayer[] = [
    // 1. Translucent cylindrical glass chamber
    {
        d: "M 18 26 A 56 13 0 0 1 130 26 V 246 A 56 14 0 0 1 18 246 Z",
        fill: "rgba(56, 189, 248, 0.07)",
    },
    // Curved glass specular edge highlights
    {
        d: "M 23 32 V 242",
        stroke: "rgba(186, 230, 253, 0.22)",
        strokeWidth: 3.5,
    },
    {
        d: "M 124 32 V 242",
        stroke: "rgba(56, 189, 248, 0.16)",
        strokeWidth: 2.5,
    },
    // 2. Left & right structural side struts
    {
        d: "M 11 24 H 19 V 248 H 11 Z M 129 24 H 137 V 248 H 129 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },
    // 3. Bottom Cylindrical Pedestal (below eye level -> top face visible)
    {
        d: "M 8 248 V 260 A 66 16 0 0 0 140 260 V 248 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    {
        d: "M 12 240 V 250 A 62 15 0 0 0 136 250 V 240 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    {
        d: "M 12 240 A 62 15 0 1 0 136 240 A 62 15 0 1 0 12 240 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    {
        d: "M 26 240 A 48 11 0 1 0 122 240 A 48 11 0 1 0 26 240 Z",
        fill: "#0a111f",
        stroke: "rgba(56, 189, 248, 0.45)",
        strokeWidth: 1.5,
    },
    // 4. Top Cylindrical Emitter Cap (just above eye level -> edge-on profile, shallow underside sliver)
    {
        d: "M 10 14 A 64 5 0 0 1 138 14 V 25 A 64 4 0 0 0 10 25 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    {
        d: "M 12 25 A 62 4 0 1 0 136 25 A 62 4 0 1 0 12 25 Z",
        fill: "#0d1626",
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.5,
    },
    {
        d: "M 30 25 A 44 2.5 0 1 0 118 25 A 44 2.5 0 1 0 30 25 Z",
        fill: "#08101e",
        stroke: "rgba(56, 189, 248, 0.35)",
        strokeWidth: 1.2,
    },
];

export class ChargerProp implements HabitatProp {
    private particleTimer = 2.0;
    public readonly bounds = { w: 148, h: 276, anchorX: 0.5, anchorY: 1.0 };
    private tapFlash = 0;

    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) { }

    onTap(): void {
        this.tapFlash = 1;
    }

    getLightSource(_timeSec: number, isFocused: boolean, renderCtx: PropRenderContext): AtmosphereLightSource {
        const active = isFocused || renderCtx.isCharging;
        return {
            x: this.x + 0.15,
            y: 1.0,
            z: this.z,
            color: renderCtx.isCharging ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN,
            radius: 115,
            intensity: (active ? 0.95 : 0.4) + this.tapFlash * 0.65,
        };
    }

    enterInteraction(): void {
        this.particleTimer = 1.8;
    }

    updateInteraction(ctx: PropInteractionContext): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 2.2;
            particleToSpawn = { symbol: "⚡", color: "#38bdf8" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.2) * 2.5,
            roll: Math.sin(ctx.phase * 1.4) * 0.05,
            breathScale: Math.sin(ctx.phase * 2.4) * 0.015,
            squash: 0,
            eyeOverride: "CURIOUS",
            particleToSpawn,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const w = 148;
        const h = 276;
        const active = isFocused || renderCtx.isCharging;
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

        ctx.save();
        ctx.scale(CHARGER_SCALE, CHARGER_SCALE);

        // 1. Soft grounding floor shadow matching cylindrical base
        const shadow = ctx.createRadialGradient(0, -4, 10, 0, -4, 82);
        shadow.addColorStop(0, "rgba(0, 0, 0, 0.52)");
        shadow.addColorStop(0.65, "rgba(0, 0, 0, 0.24)");
        shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(0, -4, 82, 19, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2. Render 3D cylindrical shell layers
        drawSvgLayers(ctx, CHARGER_CYLINDER_LAYERS, CHARGER_VIEWBOX.w, CHARGER_VIEWBOX.h, w, h, 0.5, 1.0);

        // 3. Soft vertical induction core glow & BACK half of rising energy rings (behind orb)
        const pulse = (active ? 0.22 + 0.08 * Math.sin(timeSec * 2.6) : 0.07) + this.tapFlash * 0.28;
        const coreBeam = ctx.createLinearGradient(0, -36, 0, -246);
        coreBeam.addColorStop(0, `rgba(56, 189, 248, ${pulse * 1.3})`);
        coreBeam.addColorStop(0.5, `rgba(56, 189, 248, ${pulse * 0.5})`);
        coreBeam.addColorStop(1, `rgba(56, 189, 248, ${pulse * 1.2})`);
        ctx.fillStyle = coreBeam;
        ctx.fillRect(-38, -246, 76, 210);

        // Glowing induction ring on bottom pad
        ctx.strokeStyle =
            active || this.tapFlash > 0.1 ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.35)";
        ctx.lineWidth = (active ? 2.2 : 1.5) + this.tapFlash * 1.5;
        ctx.beginPath();
        ctx.ellipse(0, -36, 42, 9.5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Back-half arcs of the rising rings (drawn behind the orb so rings wrap 360° around it)
        this.drawEnergyRings(ctx, timeSec, active || this.tapFlash > 0.15, true);

        ctx.restore();
    }

    drawActiveOverlay(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const active = isFocused || renderCtx.isCharging;
        ctx.save();
        ctx.scale(CHARGER_SCALE, CHARGER_SCALE);
        this.drawEnergyRings(ctx, timeSec, active, false);
        ctx.restore();
    }

    private drawEnergyRings(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        active: boolean,
        backHalf: boolean,
    ): void {
        const ringCount = 5;
        const speed = active ? 0.72 : 0.32;
        const phase = (timeSec * speed) % 1;
        const bottomY = -44;
        const travelH = 194;

        ctx.save();
        ctx.lineWidth = (active ? 2.2 : 1.6) + this.tapFlash * 0.8;
        if (active && !backHalf) {
            ctx.shadowColor = PROP_PALETTE.CYAN;
            ctx.shadowBlur = 8;
        }

        for (let i = 0; i < ringCount; i++) {
            const frac = (i / ringCount + phase) % 1;
            const ry = bottomY - frac * travelH;
            const fade = Math.sin(frac * Math.PI);
            const alpha = Math.min(
                1,
                fade * (backHalf ? (active ? 0.32 : 0.14) : active ? 0.85 : 0.38) +
                this.tapFlash * 0.3,
            );

            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.beginPath();
            ctx.ellipse(
                0,
                ry,
                46,
                10.5,
                0,
                backHalf ? Math.PI : 0,
                backHalf ? Math.PI * 2 : Math.PI,
            );
            ctx.stroke();
        }
        ctx.restore();
    }
}
