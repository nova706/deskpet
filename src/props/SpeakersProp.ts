import { OrbActivity } from "../pets/orb-bot/activities/OrbActivityIds";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import {
    BaseHabitatProp,
    PROP_PALETTE,
    type AtmosphereLightSource,
    type IsoPlacement,
    type PropInteractionView,
    type PropRenderContext,
} from "../core/contracts/HabitatProp";
import { drawIsoBox, drawIsoDiamond, drawIsoFaceInset } from "../core/habitat/IsoCanvasHelper";
import { ISO_STAGE } from "../core/habitat/IsoProjection";

export class SpeakersProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 0.65, spanY: 1.95, heightZ: 1.55 };
    private particleTimer = 1.4;
    private smoothBands: number[] = [0.08, 0.08, 0.08, 0.08];
    private tapFlash = 0;

    constructor(placement: IsoPlacement) {
        super({
            inspectOffset: { dgx: 1.35, dgy: 0.0, dgz: 0.5 },
            useOffset: { dgx: 1.05, dgy: 0.0, dgz: 0.55 },
            ...placement,
        });
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    getLightSource(_timeSec: number, isFocused: boolean, renderCtx: PropRenderContext): AtmosphereLightSource {
        const isJamming = renderCtx.activity === OrbActivity.JAMMING || isFocused;
        const bassEnergy = this.smoothBands[0] ?? 0.1;
        return {
            gx: this.gx + 0.65,
            gy: this.gy,
            gz: this.gz,
            color: isJamming ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN,
            radius: 105,
            intensity: Math.min(1.2, (isJamming ? 0.65 : 0.28) + bassEnergy * 0.5 + this.tapFlash * 0.6),
        };
    }

    enterInteraction(): void {
        this.particleTimer = 1.4;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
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
        const hw = ISO_STAGE.TILE_HALF_W;
        const hh = ISO_STAGE.TILE_HALF_H;
        const zPx = hh * 2;
        const isJamming = renderCtx.activity === OrbActivity.JAMMING || isFocused;
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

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

        // 1. Isometric floor shadow
        ctx.save();
        ctx.translate(3, 3);
        drawIsoDiamond(ctx, 0.75, 2.05, "rgba(0, 0, 0, 0.44)");
        ctx.restore();

        // 2. Left & Right 3D Speaker Towers (at gy = -0.68 and gy = +0.68, facing +gx)
        this.drawSpeaker(ctx, -0.68, midEnergy, bassEnergy, livePeak, isJamming);

        // 3. Center 3D Cyber-Amp Console (gy = 0, heightZ: 0.88)
        drawIsoBox(ctx, 0.50, 0.78, 0.88, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#111a2e",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // Equalizer screen on +gx front-right face of center amp
        const ampGx = 0.255;
        const hy = 0.32;
        const zBot = 0.30;
        const zTop = 0.78;

        const p0 = { x: (ampGx - -hy) * hw, y: (ampGx + -hy) * hh - zTop * zPx };
        const p1 = { x: (ampGx - hy) * hw, y: (ampGx + hy) * hh - zTop * zPx };
        const p2 = { x: (ampGx - hy) * hw, y: (ampGx + hy) * hh - zBot * zPx };
        const p3 = { x: (ampGx - -hy) * hw, y: (ampGx + -hy) * hh - zBot * zPx };

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fillStyle = "#070e1c";
        ctx.fill();
        ctx.strokeStyle = "rgba(56, 189, 248, 0.5)";
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.clip();

        const scrPt = (u: number, v: number) => ({
            x: p0.x + (p1.x - p0.x) * u,
            y: p0.y + (p1.y - p0.y) * u + (p3.y - p0.y) * v,
        });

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
            const hFrac = Math.max(0.12, level * 0.82);
            const u0 = 0.08 + col * 0.108;
            const u1 = u0 + 0.075;
            const vTop = 0.92 - hFrac;
            const vBot = 0.92;

            const b0 = scrPt(u0, vTop);
            const b1 = scrPt(u1, vTop);
            const b2 = scrPt(u1, vBot);
            const b3 = scrPt(u0, vBot);

            ctx.fillStyle = barColors[col];
            ctx.beginPath();
            ctx.moveTo(b0.x, b0.y);
            ctx.lineTo(b1.x, b1.y);
            ctx.lineTo(b2.x, b2.y);
            ctx.lineTo(b3.x, b3.y);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();

        this.drawSpeaker(ctx, 0.68, midEnergy, bassEnergy, livePeak, isJamming);
    }

    private drawSpeaker(ctx: CanvasRenderingContext2D, towerGy: number, midEnergy: number, bassEnergy: number, livePeak: number, isJamming: boolean): void {
        const hw = ISO_STAGE.TILE_HALF_W;
        const hh = ISO_STAGE.TILE_HALF_H;
        const zPx = hh * 2;

        ctx.save();
        ctx.translate(-towerGy * hw, towerGy * hh);
        drawIsoBox(ctx, 0.56, 0.54, 1.52, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#111a2e",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        drawIsoFaceInset(ctx, "LEFT", 0.275, -0.20, 0.20, 0.16, 1.34, {
            fill: "#162138",
            stroke: "#2d4166",
            ventCount: 5,
            ventColor: "#0a101d",
        });

        // Top mid-range woofer & bottom sub-woofer projected onto +gx front-right face
        const faceGx = 0.285;
        for (const [gz, baseR, energy, activeColor, idleColor] of [
            [1.08, 10, midEnergy, PROP_PALETTE.MINT, PROP_PALETTE.CYAN],
            [0.48, 13, bassEnergy, PROP_PALETTE.CYAN, "#2563eb"],
        ] as const) {
            const cx = faceGx * hw;
            const cy = faceGx * hh - gz * zPx;

            ctx.save();
            ctx.translate(cx, cy);
            // Shear to match +gx front-right face (slope -0.5)
            ctx.transform(0.85, -0.425, 0, 1, 0, 0);

            // Speaker well
            ctx.fillStyle = PROP_PALETTE.BODY_DARK;
            ctx.strokeStyle = PROP_PALETTE.STROKE;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, 0, baseR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Pulsing driver cone
            const driverR = baseR * (0.42 + energy * 0.32);
            ctx.fillStyle =
                isJamming || livePeak > 0.15 || this.tapFlash > 0.15 ? activeColor : idleColor;
            ctx.beginPath();
            ctx.arc(0, 0, driverR, 0, Math.PI * 2);
            ctx.fill();

            if (gz < 0.7 && (bassEnergy > 0.45 || this.tapFlash > 0.1)) {
                const ringAlpha = Math.max((bassEnergy - 0.45) * 0.9, this.tapFlash * 0.75);
                ctx.strokeStyle = `rgba(56, 189, 248, ${ringAlpha})`;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(0, 0, baseR + 2 + bassEnergy * 4, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }
        ctx.restore();
    }
}
