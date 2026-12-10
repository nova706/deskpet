import type { ActivityChoreography } from "../OrbActivityChoreographer";
import {
    PROP_PALETTE,
    type HabitatProp,
    type PropInteractionContext,
    type PropRenderContext,
} from "./HabitatProp";
import { drawSvgLayers, type SvgPathLayer } from "./SvgPathRenderer";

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

    onTap(): void { this.tapFlash = 1; }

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
        this.tapFlash = Math.max(0, this.tapFlash - 0.05)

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

        ctx.strokeStyle = PROP_PALETTE.MINT;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let px = 76; px <= 144; px += 4) {
            const py = 42 + Math.sin(px * 0.2 + timeSec * 4) * 6;
            if (px === 76) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        ctx.fillStyle = isFocused ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.5)";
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
        const alpha = isFocused ? 0.65 : 0.22;
        const bob = Math.sin(timeSec * 2.1) * 2;

        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([14, 8]);
        ctx.beginPath();
        ctx.ellipse(0, -112 + bob, 82, 16, 0, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
    }
}
