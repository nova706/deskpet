import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type HabitatProp,
    type PropInteractionContext,
    type PropRenderContext,
} from "../pets/orb-bot/render/props/HabitatProp";
import { drawSvgLayers, type SvgPathLayer } from "../core/habitat/SvgPathRenderer";

const HOLO_VIEWBOX = { w: 220, h: 190 } as const;

const HOLO_BASE_LAYERS: readonly SvgPathLayer[] = [
    // Floor circular emitter pedestal
    {
        d: "M 42 184 A 68 12 0 1 0 178 184 A 68 12 0 1 0 42 184 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2,
    },
    {
        d: "M 58 183 A 52 8 0 1 0 162 183 A 52 8 0 1 0 58 183 Z",
        stroke: PROP_PALETTE.CYAN,
        strokeWidth: 1.8,
    },
    // Projection light cone
    {
        d: "M 62 182 L 6 14 H 214 L 158 182 Z",
        fill: "rgba(56, 189, 248, 0.10)",
    },
    // Center floating holo-panel
    {
        d: "M 72 18 H 148 A 5 5 0 0 1 153 23 V 65 A 5 5 0 0 1 148 70 H 72 A 5 5 0 0 1 67 65 V 23 A 5 5 0 0 1 72 18 Z",
        fill: "rgba(10, 24, 46, 0.78)",
        stroke: "rgba(56, 189, 248, 0.65)",
        strokeWidth: 1.8,
    },
    // Left angled holo-panel
    {
        d: "M 10 26 L 60 34 A 4 4 0 0 1 63 38 V 76 A 4 4 0 0 1 59 80 L 10 72 A 4 4 0 0 1 6 68 V 30 A 4 4 0 0 1 10 26 Z",
        fill: "rgba(10, 24, 46, 0.74)",
        stroke: "rgba(56, 189, 248, 0.55)",
        strokeWidth: 1.6,
    },
    // Right angled holo-panel
    {
        d: "M 160 34 L 210 26 A 4 4 0 0 1 214 30 V 68 A 4 4 0 0 1 210 72 L 161 80 A 4 4 0 0 1 157 76 V 38 A 4 4 0 0 1 160 34 Z",
        fill: "rgba(10, 24, 46, 0.74)",
        stroke: "rgba(56, 189, 248, 0.55)",
        strokeWidth: 1.6,
    },
];

export class HoloTerminalProp implements HabitatProp {
    private particleTimer = 1.6;
    public readonly bounds = { w: 220, h: 190, anchorX: 0.5, anchorY: 1.0 };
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

    getLightSource(_timeSec: number, isFocused: boolean): AtmosphereLightSource {
        return {
            x: this.x,
            y: 1.0,
            z: this.z,
            color: PROP_PALETTE.CYAN,
            radius: 105,
            intensity: (isFocused ? 0.9 : 0.45) + this.tapFlash * 0.55,
        };
    }

    enterInteraction(): void {
        this.particleTimer = 1.6;
    }

    updateInteraction(ctx: PropInteractionContext): ActivityChoreography {
        const urgent = ctx.mode === "URGENT";
        const scanSpeed = urgent ? 3.2 : 1.3;
        const scanOffset = Math.sin(ctx.phase * scanSpeed) * 0.32;

        ctx.navigator.lookAt(
            ctx.baseLookAt.yaw + scanOffset,
            ctx.baseLookAt.pitch + Math.cos(ctx.phase * 1.7) * 0.08,
        );

        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = urgent ? 0.9 : 2.0;
            particleToSpawn = { symbol: urgent ? "!" : "◈", color: "#38bdf8" };
        }

        return {
            bounceY: Math.sin(ctx.phase * (urgent ? 5.5 : 2.6)) * (urgent ? 4 : 2),
            roll: 0,
            breathScale: 0,
            squash: 0,
            eyeOverride: urgent ? "SURPRISED" : "CURIOUS",
            particleToSpawn,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

        ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 88, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        drawSvgLayers(
            ctx,
            HOLO_BASE_LAYERS,
            HOLO_VIEWBOX.w,
            HOLO_VIEWBOX.h,
            220,
            190,
            0.5,
            1.0,
        );

        // Animated waveforms & bars across the 3 screens
        ctx.save();
        ctx.translate(-110, -190);

        if (this.tapFlash > 0.02) {
            ctx.strokeStyle = `rgba(56, 189, 248, ${this.tapFlash * 0.85})`;
            ctx.lineWidth = 2 + this.tapFlash * 1.5;
            ctx.beginPath();
            ctx.ellipse(110, 183, 52 + this.tapFlash * 14, 8 + this.tapFlash * 3, 0, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = `rgba(56, 189, 248, ${this.tapFlash * 0.14})`;
            ctx.beginPath();
            ctx.moveTo(62, 182);
            ctx.lineTo(6, 14);
            ctx.lineTo(214, 14);
            ctx.lineTo(158, 182);
            ctx.closePath();
            ctx.fill();
        }

        ctx.strokeStyle = this.tapFlash > 0.2 ? "#e0f2fe" : PROP_PALETTE.MINT;
        ctx.lineWidth = 1.6 + this.tapFlash * 0.8;
        ctx.beginPath();
        const amp = 6 + this.tapFlash * 5;
        for (let px = 76; px <= 144; px += 4) {
            const py = 42 + Math.sin(px * 0.2 + timeSec * (4 + this.tapFlash * 6)) * amp;
            if (px === 76) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.fillStyle =
            isFocused || this.tapFlash > 0.15 ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.5)";
        ctx.fillRect(14, 46, 26 + Math.sin(timeSec * 2.5) * 10, 4);
        ctx.fillRect(166, 46, 26 + Math.cos(timeSec * 2.5) * 10, 4);

        ctx.restore();
    }

    drawActiveOverlay(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        const alpha = Math.min(1, (isFocused ? 0.65 : 0.22) + this.tapFlash * 0.35);
        const bob = Math.sin(timeSec * 2.1) * 2;

        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = 1.8 + this.tapFlash;
        ctx.setLineDash([14, 8]);
        ctx.beginPath();
        ctx.ellipse(0, -112 + bob, 82, 16, 0, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
    }
}
