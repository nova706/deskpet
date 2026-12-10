import { OrbActivity } from "../pets/orb-bot/activities/OrbActivityIds";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type HabitatProp,
    type PropInteractionContext,
    type PropRenderContext,
} from "../pets/orb-bot/render/props/HabitatProp";
import { drawSvgLayers, type SvgPathLayer } from "../core/habitat/SvgPathRenderer";

const STEREO_VIEWBOX = { w: 236, h: 158 } as const;

const STEREO_SYSTEM_LAYERS: readonly SvgPathLayer[] = [
    // --- LEFT SPEAKER TOWER ---
    {
        d: "M 10 6 H 62 L 68 16 H 4 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },
    {
        d: "M 8 16 H 64 A 5 5 0 0 1 69 21 V 153 A 5 5 0 0 1 64 158 H 8 A 5 5 0 0 1 3 153 V 21 A 5 5 0 0 1 8 16 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    // Left tower woofer wells
    {
        d: "M 17 50 A 19 19 0 1 0 55 50 A 19 19 0 1 0 17 50 Z M 17 112 A 19 19 0 1 0 55 112 A 19 19 0 1 0 17 112 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },

    // --- RIGHT SPEAKER TOWER ---
    {
        d: "M 174 6 H 226 L 232 16 H 168 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },
    {
        d: "M 172 16 H 228 A 5 5 0 0 1 233 21 V 153 A 5 5 0 0 1 228 158 H 172 A 5 5 0 0 1 167 153 V 21 A 5 5 0 0 1 172 16 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    // Right tower woofer wells
    {
        d: "M 181 50 A 19 19 0 1 0 219 50 A 19 19 0 1 0 181 50 Z M 181 112 A 19 19 0 1 0 219 112 A 19 19 0 1 0 181 112 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },

    // --- CENTER CYBER-AMP CONSOLE ---
    // Top bevel & chassis
    {
        d: "M 78 64 H 158 L 163 72 H 73 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },
    {
        d: "M 76 72 H 160 A 5 5 0 0 1 165 77 V 153 A 5 5 0 0 1 160 158 H 76 A 5 5 0 0 1 71 153 V 77 A 5 5 0 0 1 76 72 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    // Recessed glass equalizer display screen on center amp
    {
        d: "M 82 80 H 154 A 3 3 0 0 1 157 83 V 126 A 3 3 0 0 1 154 129 H 82 A 3 3 0 0 1 79 126 V 83 A 3 3 0 0 1 82 80 Z",
        fill: "#070e1c",
        stroke: "rgba(56, 189, 248, 0.45)",
        strokeWidth: 1.4,
    },
    // Rotary gain/bass dials & status LEDs below screen
    {
        d: "M 86 143 A 7 7 0 1 0 100 143 A 7 7 0 1 0 86 143 Z M 136 143 A 7 7 0 1 0 150 143 A 7 7 0 1 0 136 143 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.5,
    },
    {
        d: "M 108 141 H 114 V 145 H 108 Z M 122 141 H 128 V 145 H 122 Z",
        fill: PROP_PALETTE.MINT,
    },
];

export class SpeakersProp implements HabitatProp {
    private particleTimer = 1.4;
    private smoothBands = [0.08, 0.08, 0.08, 0.08];
    public readonly bounds = { w: 236, h: 158, anchorX: 0.5, anchorY: 1.0 };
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
        const isJamming = renderCtx.activity === OrbActivity.JAMMING || isFocused;
        const bassEnergy = this.smoothBands[0] ?? 0.1;
        return {
            x: this.x,
            y: 1.0,
            z: this.z + 0.08,
            color: isJamming ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN,
            radius: 120,
            intensity: Math.min(1.2, (isJamming ? 0.65 : 0.28) + bassEnergy * 0.5 + this.tapFlash * 0.6),
        };
    }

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
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const w = 236;
        const h = 158;
        const isJamming = renderCtx.activity === OrbActivity.JAMMING || isFocused;
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

        // Blend live FFT bands with rhythmic fallback if jamming without mic input
        const livePeak = Math.max(...renderCtx.audioBands);
        for (let i = 0; i < 4; i++) {
            const liveVal = renderCtx.audioBands[i] ?? 0;
            const synthVal = isJamming
                ? 0.25 + 0.65 * Math.abs(Math.sin(timeSec * (6.5 + i * 1.7) + i * 1.2))
                : 0.08 + 0.05 * Math.sin(timeSec * 2 + i);
            const target = Math.max(
                this.tapFlash * (0.9 - i * 0.12),
                livePeak > 0.06 ? Math.max(liveVal, synthVal * 0.35) : synthVal,
            );
            this.smoothBands[i] += (target - this.smoothBands[i]) * 0.35;
        }

        const bassEnergy = this.smoothBands[0];
        const midEnergy = this.smoothBands[2];

        // 1. Wide grounding floor shadow under stereo system
        ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 124, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2. Render SVG stereo towers & center amp chassis
        drawSvgLayers(
            ctx,
            STEREO_SYSTEM_LAYERS,
            STEREO_VIEWBOX.w,
            STEREO_VIEWBOX.h,
            w,
            h,
            0.5,
            1.0,
        );

        // 3. Transform into viewBox coordinates for pulsing speaker cones & live equalizer bars
        ctx.save();
        ctx.translate(-w * 0.5, -h);

        // Left & Right Tower Speaker Cones (reacting to live sub-bass & mid frequencies)
        const towerCentersX = [36, 200];
        for (const cx of towerCentersX) {
            // Top mid-range driver
            const topR = 5.5 + midEnergy * 4.5;
            ctx.fillStyle =
                isJamming || livePeak > 0.15 || this.tapFlash > 0.15
                    ? PROP_PALETTE.MINT
                    : PROP_PALETTE.CYAN;
            ctx.beginPath();
            ctx.arc(cx, 50, topR, 0, Math.PI * 2);
            ctx.fill();

            // Bottom sub-bass woofer
            const botR = 6.5 + bassEnergy * 6.0;
            ctx.fillStyle =
                isJamming || livePeak > 0.15 || this.tapFlash > 0.15
                    ? PROP_PALETTE.CYAN
                    : "#2563eb";
            ctx.beginPath();
            ctx.arc(cx, 112, botR, 0, Math.PI * 2);
            ctx.fill();

            // Subtle bass shockwave ring when bass hits hard or tapped
            if (bassEnergy > 0.45 || this.tapFlash > 0.1) {
                const ringAlpha = Math.max((bassEnergy - 0.45) * 0.9, this.tapFlash * 0.75);
                ctx.strokeStyle = `rgba(56, 189, 248, ${ringAlpha})`;
                ctx.lineWidth = 1.5 + this.tapFlash;
                ctx.beginPath();
                ctx.arc(cx, 112, 13 + bassEnergy * 5 + (1 - this.tapFlash) * 4, 0, Math.PI * 2);
                ctx.stroke();
            }
        }

        // Center Amp Live Equalizer Bars (8 segmented LED bars driven by the 4 FFT bands)
        const screenX = 85;
        const screenBottomY = 124;
        const maxBarH = 38;
        const barColors = [
            PROP_PALETTE.CYAN,
            PROP_PALETTE.CYAN,
            PROP_PALETTE.MINT,
            PROP_PALETTE.MINT,
            PROP_PALETTE.VIOLET,
            PROP_PALETTE.VIOLET,
            PROP_PALETTE.PINK,
            PROP_PALETTE.PINK,
        ];

        for (let col = 0; col < 8; col++) {
            const bandIdx = Math.floor(col / 2);
            const jitter = 0.88 + 0.12 * Math.sin(timeSec * 11 + col * 1.9);
            const level = Math.min(1, this.smoothBands[bandIdx] * jitter);
            const barH = Math.max(3, level * maxBarH);
            const bx = screenX + col * 8.5;

            ctx.fillStyle = barColors[col];
            ctx.fillRect(bx, screenBottomY - barH, 6, barH);

            // Peak cap dot floating just above each bar
            ctx.fillStyle = "#e2f2ff";
            ctx.fillRect(bx, screenBottomY - barH - 3, 6, 1.5);
        }

        ctx.restore();
    }
}
