import { ActivityChoreography } from "../OrbActivityChoreographer";
import { PROP_PALETTE, PropInteractionContext, type HabitatProp, type PropRenderContext } from "./HabitatProp";

export class HoloTerminalProp implements HabitatProp {
    public readonly frontShellZ: number;
    private particleTimer: number = 0;

    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) {
        // Foreground holo-ring renders in front of the orb when it hovers inside the station
        this.frontShellZ = z + 0.06;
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
        const bob = Math.sin(timeSec * 2.1) * 3;
        const glowAlpha = isFocused ? 0.85 : 0.45;

        // Grounding floor shadow & emitter pad at y = 0
        ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 88, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.strokeStyle = isFocused ? PROP_PALETTE.CYAN : PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -4, 68, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing emitter ring on floor
        ctx.strokeStyle = `rgba(56, 189, 248, ${glowAlpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -5, 52, 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Upward projection beam
        const beam = ctx.createLinearGradient(0, -6, 0, -175);
        beam.addColorStop(0, isFocused ? "rgba(56, 189, 248, 0.22)" : "rgba(56, 189, 248, 0.09)");
        beam.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-48, -6);
        ctx.lineTo(-104, -175);
        ctx.lineTo(104, -175);
        ctx.lineTo(48, -6);
        ctx.closePath();
        ctx.fill();

        // 1. Center Back Holo-Screen
        this.drawHoloPanel(ctx, -42, -172 + bob, 84, 52, timeSec, isFocused, 0);

        // 2. Left Angled Holo-Screen (wrap-around ring)
        ctx.save();
        ctx.translate(-78, -158 - bob * 0.7);
        ctx.transform(1, 0.14, 0, 1, 0, 0);
        this.drawHoloPanel(ctx, -28, 0, 56, 46, timeSec, isFocused, 1.5);
        ctx.restore();

        // 3. Right Angled Holo-Screen (wrap-around ring)
        ctx.save();
        ctx.translate(78, -158 - bob * 0.7);
        ctx.transform(1, -0.14, 0, 1, 0, 0);
        this.drawHoloPanel(ctx, -28, 0, 56, 46, timeSec, isFocused, 3.0);
        ctx.restore();
    }

    drawForegroundLayer(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        const alpha = isFocused ? 0.65 : 0.22;
        const bob = Math.sin(timeSec * 2.1) * 2;

        // Subtle translucent foreground holo-arc completing the circle around the orb
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([14, 8]);
        ctx.beginPath();
        ctx.ellipse(0, -112 + bob, 82, 16, 0, 0.12 * Math.PI, 0.88 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
    }

    private drawHoloPanel(
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        timeSec: number,
        isFocused: boolean,
        phaseOffset: number,
    ): void {
        ctx.fillStyle = "rgba(10, 24, 46, 0.72)";
        ctx.strokeStyle = isFocused ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.5)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 5);
        ctx.fill();
        ctx.stroke();

        // Animated waveform / telemetry inside each holo-panel
        ctx.strokeStyle = phaseOffset === 0 ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let px = x + 8; px <= x + w - 8; px += 4) {
            const py = y + h * 0.45 + Math.sin(px * 0.2 + timeSec * 3.8 + phaseOffset) * 6;
            if (px === x + 8) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();

        // Bottom data bar
        ctx.fillStyle = isFocused ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.45)";
        const barW = (w - 16) * (0.45 + 0.35 * Math.sin(timeSec * 2 + phaseOffset));
        ctx.fillRect(x + 8, y + h - 11, barW, 4);
    }
}
