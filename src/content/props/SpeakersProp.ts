import type { Vec3 } from "../../contracts/Grid3D";
import {
    PROP_PALETTE,
    type PropInteractionView,
    type PropRenderContext,
} from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import {
    drawIsoBox,
    drawIsoDiamond,
    drawIsoFaceInset,
    drawIsoVerticalQuad,
    translateIso,
} from "../../scene/IsoCanvasHelper";
import { isoLocal } from "../../scene/IsoProjection";
import { OrbActivity } from "../pets/orb-bot/activities/OrbActivityIds";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class SpeakersProp extends BaseHabitatProp<ActivityChoreography> {
    readonly size: Vec3 = { x: 1, y: 3, z: 4 };
    private readonly smoothBands: number[] = [0.15, 0.15, 0.15, 0.15];
    private tapFlash = 0;

    constructor(position: Vec3) {
        super(position);
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        ctx.lookAt(ctx.baseYaw + Math.sin(ctx.phase * 4.2) * 0.25, -Math.abs(Math.sin(ctx.phase * 6.5)) * 0.16);
        const beat = Math.abs(Math.sin(ctx.phase * 6.5));
        return {
            bounceY: -beat * 12 * ctx.vitality,
            roll: Math.sin(ctx.phase * 3.25) * 0.13,
            breathScale: 0,
            squash: beat > 0.88 ? 0.3 : 0,
            eyeOverride: "LOVE_SQUINT",
            particleToSpawn: null,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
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

        // 1. Isometric floor shadow (1 x 3 blocks)
        ctx.save();
        ctx.translate(3, 3);
        drawIsoDiamond(ctx, 1.05, 3.05, "rgba(0, 0, 0, 0.44)");
        ctx.restore();

        // 2. Left 3D Speaker Tower (at y = -1.02, facing +x)
        this.drawSpeaker(ctx, -1.02, midEnergy, bassEnergy, livePeak, isJamming);

        // 3. Center 3D Cyber-Amp Console (y = 0, z: 2.4 blocks)
        drawIsoBox(ctx, 0.78, 1.15, 2.4, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#111a2e",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // Equalizer screen on +x front-right face of center amp
        drawIsoVerticalQuad(
            ctx,
            0.395, -0.48,
            0.395, 0.48,
            0.85, 2.15,
            { fill: "#070e1c", stroke: "rgba(56, 189, 248, 0.5)", lineWidth: 1.3 },
            (scrPt) => {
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
            },
        );

        // 4. Right 3D Speaker Tower (at y = +1.02, facing +x)
        this.drawSpeaker(ctx, 1.02, midEnergy, bassEnergy, livePeak, isJamming);
    }

    private drawSpeaker(
        ctx: CanvasRenderingContext2D,
        towerY: number,
        midEnergy: number,
        bassEnergy: number,
        livePeak: number,
        isJamming: boolean,
    ): void {
        ctx.save();
        translateIso(ctx, 0, towerY, 0);
        drawIsoBox(ctx, 0.84, 0.82, 4.1, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#111a2e",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        drawIsoFaceInset(ctx, "LEFT", 0.415, -0.30, 0.30, 0.45, 3.65, {
            fill: "#162138",
            stroke: "#2d4166",
            ventCount: 5,
            ventColor: "#0a101d",
        });

        const drivers = [
            { z: 2.95, baseR: 10, energy: midEnergy, activeColor: PROP_PALETTE.MINT, idleColor: PROP_PALETTE.CYAN },
            { z: 1.35, baseR: 13, energy: bassEnergy, activeColor: PROP_PALETTE.CYAN, idleColor: "#2563eb" },
        ];

        for (const d of drivers) {
            const center = isoLocal(0.425, 0, d.z);

            ctx.save();
            ctx.translate(center.x, center.y);
            ctx.transform(0.85, -0.425, 0, 1, 0, 0);

            ctx.fillStyle = PROP_PALETTE.BODY_DARK;
            ctx.strokeStyle = PROP_PALETTE.STROKE;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(0, 0, d.baseR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            const driverR = d.baseR * (0.42 + d.energy * 0.32);
            ctx.fillStyle =
                isJamming || livePeak > 0.15 || this.tapFlash > 0.15 ? d.activeColor : d.idleColor;
            ctx.beginPath();
            ctx.arc(0, 0, driverR, 0, Math.PI * 2);
            ctx.fill();

            if (d.z < 2.0 && (bassEnergy > 0.45 || this.tapFlash > 0.1)) {
                const ringAlpha = Math.max((bassEnergy - 0.45) * 0.9, this.tapFlash * 0.75);
                ctx.strokeStyle = `rgba(56, 189, 248, ${ringAlpha})`;
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.arc(0, 0, d.baseR + 2 + bassEnergy * 4, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.restore();
        }
        ctx.restore();
    }
}
