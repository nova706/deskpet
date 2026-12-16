import type { Vec3 } from "../../contracts/Grid3D";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type PropInteractionView,
    type PropRenderContext,
} from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { drawIsoBox, drawIsoDiamond, drawIsoVerticalQuad } from "../../scene/IsoCanvasHelper";
import { ISO_STAGE } from "../../scene/IsoProjection";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class HoloTerminalProp extends BaseHabitatProp<ActivityChoreography> {
    readonly size: Vec3 = { x: 2, y: 2, z: 5 };
    override readonly frontDir = { dx: 1, dy: 1 };
    override readonly dockInside = true;
    override readonly entryDir = { dx: -1, dy: -1 };
    override readonly useYaw = 0;

    private particleTimer = 1.6;
    private tapFlash = 0;

    constructor(position: Vec3) {
        super(position);
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    getLightSource(_timeSec: number, isFocused: boolean): AtmosphereLightSource {
        const center = this.getWorldCenter();
        return {
            x: center.x,
            y: center.y,
            z: center.z,
            color: PROP_PALETTE.CYAN,
            radius: 105,
            intensity: (isFocused ? 0.95 : 0.45) + this.tapFlash * 0.55,
        };
    }

    enterInteraction(): void {
        this.particleTimer = 1.6;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        const urgent = ctx.mode === "URGENT";
        const scanSpeed = urgent ? 3.2 : 1.4;
        const scanOffset = Math.sin(ctx.phase * scanSpeed) * 0.48;

        ctx.lookAt(
            ctx.baseYaw + scanOffset,
            -0.06 + Math.cos(ctx.phase * 1.7) * 0.07,
        );

        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = urgent ? 0.9 : 2.0;
            particleToSpawn = { symbol: urgent ? "!" : "◈", color: "#38bdf8" };
        }

        return {
            bounceY: Math.sin(ctx.phase * (urgent ? 5.5 : 2.4)) * (urgent ? 3.5 : 2.0),
            roll: Math.sin(ctx.phase * 1.2) * 0.04,
            breathScale: 0,
            squash: 0,
            eyeOverride: urgent ? "SURPRISED" : "CURIOUS",
            particleToSpawn,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        _timeSec: number,
        _isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);
        const zPx = ISO_STAGE.BLOCK_Z_PX;

        ctx.save();
        ctx.translate(0, 3);
        drawIsoDiamond(ctx, 1.85, 1.85, "rgba(0, 0, 0, 0.42)");
        ctx.restore();

        // Low-profile emitter disc pad (0.42 blocks tall, matching original 0.14 * 44px = ~6.5px)
        drawIsoBox(ctx, 1.42, 1.42, 0.42, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        const emitterY = -0.42 * zPx;
        ctx.strokeStyle = PROP_PALETTE.CYAN;
        ctx.lineWidth = 1.8 + this.tapFlash * 1.2;
        ctx.beginPath();
        ctx.ellipse(0, emitterY, 30 + this.tapFlash * 6, 15 + this.tapFlash * 3, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#081224";
        ctx.beginPath();
        ctx.ellipse(0, emitterY, 20, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        const coneTopY = -4.8 * zPx;
        const coneGrad = ctx.createLinearGradient(0, emitterY, 0, coneTopY);
        coneGrad.addColorStop(0, `rgba(56, 189, 248, ${0.24 + this.tapFlash * 0.18})`);
        coneGrad.addColorStop(1, "rgba(56, 189, 248, 0.04)");
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(-24, emitterY);
        ctx.lineTo(-82, coneTopY + 14);
        ctx.lineTo(0, coneTopY - 8);
        ctx.lineTo(82, coneTopY + 14);
        ctx.lineTo(24, emitterY);
        ctx.closePath();
        ctx.fill();
    }

    drawActiveOverlay(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const zPx = ISO_STAGE.BLOCK_Z_PX;
        const centerY = -2.85 * zPx;
        const bob = Math.sin(timeSec * 2.1) * 2;
        const isDocked = Boolean(isFocused && renderCtx.isPropDocked);

        if (isDocked || this.tapFlash > 0.05) {
            const pulse = 0.75 + 0.25 * Math.sin(timeSec * 2.8);
            ctx.save();

            const aura = ctx.createRadialGradient(0, centerY, 4, 0, centerY, 48);
            aura.addColorStop(0, `rgba(56, 189, 248, ${0.24 * pulse})`);
            aura.addColorStop(0.65, `rgba(56, 189, 248, ${0.08 * pulse})`);
            aura.addColorStop(1, "rgba(56, 189, 248, 0)");
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(0, centerY, 48, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = `rgba(56, 189, 248, ${0.72 * pulse})`;
            ctx.lineWidth = 1.8 + this.tapFlash;
            ctx.setLineDash([10, 6]);
            ctx.beginPath();
            ctx.ellipse(0, centerY + 6 + bob, 44, 22, 0, 0.08 * Math.PI, 0.92 * Math.PI);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.restore();
        }

        // Front-facing translucent holographic panels always render in foreground
        this.drawHoloPanels(ctx, timeSec, isFocused, isDocked ? 0.36 : 0.62);
    }

    private drawHoloPanels(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        glassAlpha: number,
    ): void {
        const bobZ = Math.sin(timeSec * 2.2) * 0.10;
        const style = {
            fill: `rgba(10, 24, 46, ${glassAlpha})`,
            stroke: isFocused || this.tapFlash > 0.15 ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.65)",
            lineWidth: isFocused ? 1.8 : 1.4,
        };

        // Left Front Wing Panel
        drawIsoVerticalQuad(ctx, -0.50, 1.42, 0.18, 1.06, 2.15 + bobZ, 3.85 + bobZ, style, (pt) => {
            for (let row = 0; row < 4; row++) {
                const v = 0.22 + row * 0.18;
                const w = 0.25 + 0.45 * Math.abs(Math.sin(timeSec * 2.4 + row * 1.3));
                const a = pt(0.12, v);
                const b = pt(0.12 + w, v);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.strokeStyle = row % 2 === 0 ? PROP_PALETTE.CYAN : PROP_PALETTE.MINT;
                ctx.lineWidth = 2.2;
                ctx.stroke();
            }
        });

        // Right Front Wing Panel
        drawIsoVerticalQuad(ctx, 1.06, 0.18, 1.42, -0.50, 2.15 + bobZ, 3.85 + bobZ, style, (pt) => {
            for (let row = 0; row < 4; row++) {
                const v = 0.22 + row * 0.18;
                const w = 0.25 + 0.45 * Math.abs(Math.cos(timeSec * 2.2 + row * 1.1));
                const a = pt(0.12, v);
                const b = pt(0.12 + w, v);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.strokeStyle = row % 2 === 0 ? PROP_PALETTE.VIOLET : PROP_PALETTE.CYAN;
                ctx.lineWidth = 2.2;
                ctx.stroke();
            }
        });

        // Center Front Waveform Panel
        drawIsoVerticalQuad(ctx, 0.30, 1.00, 1.00, 0.30, 1.88 + bobZ, 3.78 + bobZ, style, (pt) => {
            ctx.strokeStyle = this.tapFlash > 0.2 ? "#e0f2fe" : PROP_PALETTE.MINT;
            ctx.lineWidth = 1.6 + this.tapFlash * 0.6;
            ctx.beginPath();
            const amp = 0.16 + this.tapFlash * 0.12;
            for (let i = 0; i <= 18; i++) {
                const u = 0.08 + (i / 18) * 0.84;
                const v = 0.5 + Math.sin(u * 12 + timeSec * (4.5 + this.tapFlash * 5)) * amp;
                const p = pt(u, v);
                if (i === 0) ctx.moveTo(p.x, p.y);
                else ctx.lineTo(p.x, p.y);
            }
            ctx.stroke();
        });
    }
}
