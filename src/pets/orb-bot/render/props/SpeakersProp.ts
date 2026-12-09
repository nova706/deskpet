import { OrbActivity } from "../../activities/OrbActivityIds";
import { ActivityChoreography } from "../OrbActivityChoreographer";
import { PROP_PALETTE, PropInteractionContext, type HabitatProp, type PropRenderContext } from "./HabitatProp";

export class SpeakersProp implements HabitatProp {
    private particleTimer: number = 0;

    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) {}

    enterInteraction(): void {
        this.particleTimer = 1.4;
    }

    updateInteraction(ctx: PropInteractionContext): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.4;
            particleToSpawn = { symbol: "♪", color: "#34d399" };
        }

        const pulse = Math.abs(Math.sin(ctx.phase * 5.8));
        return {
            bounceY: -pulse * 8 * ctx.vitality,
            roll: Math.sin(ctx.phase * 2.9) * 0.1,
            breathScale: 0,
            squash: 0,
            eyeOverride: "LOVE_SQUINT",
            particleToSpawn,
        };
    }


    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        _isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const w = 78;
        const h = 138;
        const isJamming = renderCtx.activity === OrbActivity.JAMMING;
        const energy = isJamming
            ? 0.75 + 0.25 * Math.sin(timeSec * 10)
            : Math.max(0.12, renderCtx.audioLevel);

        // Floor shadow (y = 0 is floor)
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 48, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // 3D top bevel
        ctx.fillStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.strokeStyle = isJamming ? PROP_PALETTE.MINT : PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-w / 2 + 8, -h - 10);
        ctx.lineTo(w / 2 - 8, -h - 10);
        ctx.lineTo(w / 2, -h);
        ctx.lineTo(-w / 2, -h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Main cabinet resting on y = 0
        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h, w, h, 7);
        ctx.fill();
        ctx.stroke();

        // Top & bottom speaker cones
        const pulseR = energy * 3.5;
        for (const cy of [-h * 0.72, -h * 0.28]) {
            ctx.fillStyle = PROP_PALETTE.BODY_DARK;
            ctx.strokeStyle = PROP_PALETTE.STROKE;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, cy, 22 + pulseR * 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = isJamming ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN;
            ctx.beginPath();
            ctx.arc(0, cy, 6 + pulseR * 0.5, 0, Math.PI * 2);
            ctx.fill();
        }

        // Floating equalizer bars above speaker
        const barColors = [PROP_PALETTE.CYAN, PROP_PALETTE.MINT, PROP_PALETTE.PINK, PROP_PALETTE.CYAN];
        for (let b = 0; b < 4; b++) {
            const wave = Math.abs(Math.sin(timeSec * (isJamming ? 9 : 2.5) + b * 1.3));
            const bh = 6 + wave * (isJamming ? 32 : 12);
            ctx.fillStyle = barColors[b];
            ctx.fillRect(-26 + b * 14, -h - 18 - bh, 9, bh);
        }
    }
}
