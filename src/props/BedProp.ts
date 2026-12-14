import { CoreActivity } from "../core/contracts/Activity";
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
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class BedProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 1.15, spanY: 1.15, heightZ: 0.42 };
    private particleTimer = 1.6;
    private tapFlash = 0;

    constructor(placement: IsoPlacement) {
        super({
            inspectOffset: { dgx: 0.65, dgy: 1.15, dgz: 0.62 },
            useOffset: { dgx: 0.0, dgy: 0.0, dgz: 0.54 },
            useYaw: 0,
            ...placement,
        });
    }

    onTap(): void {
        this.tapFlash = 1.0;
    }

    getLightSource(_timeSec: number, isFocused: boolean, renderCtx: PropRenderContext): AtmosphereLightSource {
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        return {
            gx: this.gx,
            gy: this.gy + 0.25,
            gz: this.gz,
            color: PROP_PALETTE.VIOLET,
            radius: 90,
            intensity: (isSleeping || isFocused ? 0.85 : 0.38) + this.tapFlash * 0.65,
        };
    }

    enterInteraction(): void {
        this.particleTimer = 1.6;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.9;
            particleToSpawn = { symbol: "✦", color: "#8b5cf6" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.0) * 1.4,
            roll: Math.sin(ctx.phase * 1.3) * 0.03,
            breathScale: Math.sin(ctx.phase * 2.0) * 0.02,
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
        const zPx = ISO_STAGE.TILE_HALF_H * 2;
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        const active = isSleeping || isFocused || this.tapFlash > 0.05;
        this.tapFlash = Math.max(0, this.tapFlash - 0.045);

        const padH = 0.14 * zPx;
        const dishRx = 38;
        const dishRy = 19;

        // 1. Soft Isometric Floor Shadow
        ctx.save();
        ctx.translate(2, 4);
        drawIsoDiamond(ctx, 1.24, 1.24, "rgba(0, 0, 0, 0.45)");
        ctx.restore();

        // 2. Low-Profile Chamfered Isometric Base Plate (z: 0 -> 0.14)
        drawIsoBox(ctx, 1.12, 1.12, 0.14, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        drawIsoFaceInset(ctx, "LEFT", 0.565, -0.42, 0.42, 0.03, 0.11, {
            fill: "#0d1424",
            ventCount: 1,
            ventColor: PROP_PALETTE.VIOLET,
        });

        drawIsoFaceInset(ctx, "RIGHT", 0.565, -0.42, 0.42, 0.03, 0.11, {
            fill: "#0a101d",
            ventCount: 1,
            ventColor: PROP_PALETTE.CYAN,
        });

        // Corner status indicator pips on top deck
        ctx.fillStyle = active ? PROP_PALETTE.VIOLET : PROP_PALETTE.CYAN;
        ctx.fillRect(-3, -padH + 13, 6, 2.5);
        ctx.fillRect(-3, -padH - 15, 6, 2.5);

        // 3. Recessed Concave Induction Bowl on Top Surface
        const bowlGrad = ctx.createRadialGradient(0, -padH + 3, 4, 0, -padH, dishRx);
        bowlGrad.addColorStop(0, "#050811");
        bowlGrad.addColorStop(0.7, "#0b1122");
        bowlGrad.addColorStop(1, "#182440");

        ctx.fillStyle = bowlGrad;
        ctx.beginPath();
        ctx.ellipse(0, -padH, dishRx, dishRy, 0, 0, Math.PI * 2);
        ctx.fill();

        // Inner concentric magnetic coil ring
        const pulse = active ? 0.85 + 0.15 * Math.sin(timeSec * 2.4) : 0.42;
        ctx.save();
        ctx.strokeStyle = PROP_PALETTE.VIOLET;
        ctx.globalAlpha = Math.min(1, pulse + this.tapFlash * 0.45);
        ctx.lineWidth = active ? 2.2 : 1.5;
        if (active) {
            ctx.shadowColor = PROP_PALETTE.VIOLET;
            ctx.shadowBlur = 8 + this.tapFlash * 8;
        }
        ctx.beginPath();
        ctx.ellipse(0, -padH, dishRx - 4, dishRy - 2, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.lineWidth = 1.2;
        ctx.globalAlpha *= 0.55;
        ctx.beginPath();
        ctx.ellipse(0, -padH + 1, dishRx * 0.62, dishRy * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 4. Back Curved Stabilizer Bumper (behind Orb Bot when docked)
        this.drawStabilizerArc(ctx, -padH - 3, dishRx + 3, dishRy + 2, true, active);
    }

    drawActiveOverlay(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        if (!isFocused || !renderCtx.isPropDocked) return;
        const zPx = ISO_STAGE.TILE_HALF_H * 2;
        const padH = 0.14 * zPx;
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        const active = isSleeping || isFocused || this.tapFlash > 0.05;

        // Front Curved Stabilizer Bumper (draws in front of Orb Bot to cradle it inside the ring)
        this.drawStabilizerArc(ctx, -padH - 3, 41, 21, false, active);

        if (!active) return;

        // Subtle rising violet magnetic cradle ring around the lower hemisphere of Orb Bot
        const floatBob = Math.sin(timeSec * 2.2) * 1.5;
        const alpha = 0.55 + 0.25 * Math.sin(timeSec * 2.6);
        ctx.save();
        ctx.strokeStyle = `rgba(139, 92, 246, ${alpha})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, -padH - 12 + floatBob, 33, 16.5, 0, 0.06 * Math.PI, 0.94 * Math.PI);
        ctx.stroke();
        ctx.restore();
    }

    private drawStabilizerArc(
        ctx: CanvasRenderingContext2D,
        centerY: number,
        rx: number,
        ry: number,
        backHalf: boolean,
        active: boolean,
    ): void {
        const startAngle = backHalf ? Math.PI * 1.12 : Math.PI * 0.12;
        const endAngle = backHalf ? Math.PI * 1.88 : Math.PI * 0.88;

        ctx.save();
        ctx.lineCap = "round";

        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.ellipse(0, centerY, rx, ry, 0, startAngle, endAngle);
        ctx.stroke();

        ctx.strokeStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.ellipse(0, centerY, rx, ry, 0, startAngle, endAngle);
        ctx.stroke();

        ctx.strokeStyle = active ? PROP_PALETTE.VIOLET : "rgba(139, 92, 246, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, centerY - 1, rx - 1, ry - 0.5, 0, startAngle + 0.08, endAngle - 0.08);
        ctx.stroke();

        ctx.restore();
    }
}
