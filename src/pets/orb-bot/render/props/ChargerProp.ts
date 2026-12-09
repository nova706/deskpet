import { ActivityChoreography } from "../OrbActivityChoreographer";
import { PROP_PALETTE, PropInteractionContext, type HabitatProp, type PropRenderContext } from "./HabitatProp";

export class ChargerProp implements HabitatProp {
    public readonly frontShellZ: number;
    private particleTimer: number = 0;

    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) {
        // Front glass rungs render over the orb when orbZ <= z + 0.05
        this.frontShellZ = z + 0.05;
    }

    enterInteraction(): void {
        this.particleTimer = 1.8;
    }

    updateInteraction(ctx: PropInteractionContext): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 2.0;
            particleToSpawn = { symbol: "⚡", color: "#38bdf8" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.8) * 2.5,
            roll: Math.sin(ctx.phase * 1.5) * 0.06,
            breathScale: 0,
            squash: 0,
            eyeOverride: "CURIOUS",
            particleToSpawn,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        _timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const w = 132;
        const h = 264;
        const active = isFocused || renderCtx.isCharging;

        // Floor contact shadow (y = 0 is floor)
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 74, 16, 0, 0, Math.PI * 2);
        ctx.fill();

        // Glowing floor pad
        ctx.fillStyle = active ? "rgba(56, 189, 248, 0.28)" : "rgba(56, 189, 248, 0.10)";
        ctx.beginPath();
        ctx.ellipse(0, -6, 50, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // Back cylinder tint & vertical side struts (drawn behind orb)
        const tubeGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
        tubeGrad.addColorStop(0, "rgba(56, 189, 248, 0.20)");
        tubeGrad.addColorStop(0.5, "rgba(56, 189, 248, 0.05)");
        tubeGrad.addColorStop(1, "rgba(56, 189, 248, 0.20)");
        ctx.fillStyle = tubeGrad;
        ctx.fillRect(-w / 2 + 8, -h + 20, w - 16, h - 40);

        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.fillRect(-w / 2 + 4, -h + 18, 10, h - 36);
        ctx.strokeRect(-w / 2 + 4, -h + 18, 10, h - 36);
        ctx.fillRect(w / 2 - 14, -h + 18, 10, h - 36);
        ctx.strokeRect(w / 2 - 14, -h + 18, 10, h - 36);

        // Bottom base & top emitter cap
        ctx.fillStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.strokeStyle = active ? PROP_PALETTE.CYAN : PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -22, w, 22, 7);
        ctx.roundRect(-w / 2, -h, w, 22, 7);
        ctx.fill();
        ctx.stroke();
    }

    drawForegroundLayer(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const h = 264;
        const active = isFocused || renderCtx.isCharging;
        const speed = active ? 2.4 : 0.75;
        const phase = (timeSec * speed) % 1;

        for (let i = 0; i < 7; i++) {
            const frac = (i / 7 + phase) % 1;
            const ry = -28 - frac * (h - 56);
            const alpha = Math.sin(frac * Math.PI) * (active ? 0.85 : 0.35);
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(0, ry, 38, 7, 0, 0, Math.PI);
            ctx.stroke();
        }
    }
}
