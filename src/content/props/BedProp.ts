import { CoreActivity } from "../../contracts/Activity";
import type { Vec3 } from "../../contracts/Grid3D";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type PropInteractionView,
    type PropRenderContext,
} from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { drawIsoBox, drawIsoDiamond, drawIsoFaceInset } from "../../scene/IsoCanvasHelper";
import { ISO_STAGE } from "../../scene/IsoProjection";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class BedProp extends BaseHabitatProp<ActivityChoreography> {
    readonly size: Vec3 = { x: 2, y: 2, z: 2 };
    //override readonly frontSide: PropFrontSide = "LEFT";
    override readonly dockInside = true;
    override readonly useYaw = 0;

    private particleTimer = 1.6;
    private tapFlash = 0;

    constructor(position: Vec3, flipped: boolean = false) {
        super(position, flipped);
    }

    onTap(): void {
        this.tapFlash = 1.0;
    }

    getLightSource(_timeSec: number, isFocused: boolean, renderCtx: PropRenderContext): AtmosphereLightSource {
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        const center = this.getWorldCenter();
        return {
            x: center.x,
            y: center.y + 0.35,
            z: center.z,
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
        const zPx = ISO_STAGE.BLOCK_Z_PX;
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        const active = isSleeping || isFocused || this.tapFlash > 0.05;
        this.tapFlash = Math.max(0, this.tapFlash - 0.045);

        const padBlocks = 0.42;
        const padH = padBlocks * zPx;
        const dishRx = 42;
        const dishRy = 21;

        // 1. Soft Isometric Floor Shadow (2x2 block footprint)
        ctx.save();
        ctx.translate(2, 4);
        drawIsoDiamond(ctx, 1.85, 1.85, "rgba(0, 0, 0, 0.45)");
        ctx.restore();

        // 2. Low-Profile Chamfered Isometric Base Plate
        drawIsoBox(ctx, 1.68, 1.68, padBlocks, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        drawIsoFaceInset(ctx, "LEFT", 0.845, -0.62, 0.62, 0.09, 0.33, {
            fill: "#0d1424",
            ventCount: 1,
            ventColor: PROP_PALETTE.VIOLET,
        });

        drawIsoFaceInset(ctx, "RIGHT", 0.845, -0.62, 0.62, 0.09, 0.33, {
            fill: "#0a101d",
            ventCount: 1,
            ventColor: PROP_PALETTE.CYAN,
        });

        // Corner status indicator pips on top deck
        ctx.fillStyle = active ? PROP_PALETTE.VIOLET : PROP_PALETTE.CYAN;
        ctx.fillRect(-3, -padH + 14, 6, 2.5);
        ctx.fillRect(-3, -padH - 16, 6, 2.5);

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
        const zPx = ISO_STAGE.BLOCK_Z_PX;
        const padH = 0.42 * zPx;
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        const active = isSleeping || isFocused || this.tapFlash > 0.05;

        // Front Curved Stabilizer Bumper (draws in front of Orb Bot to cradle it inside the ring)
        this.drawStabilizerArc(ctx, -padH - 3, 45, 22.5, false, active);

        if (!active) return;

        // Subtle rising violet magnetic cradle ring around the lower hemisphere of Orb Bot
        const floatBob = Math.sin(timeSec * 2.2) * 1.5;
        const alpha = 0.55 + 0.25 * Math.sin(timeSec * 2.6);
        ctx.save();
        ctx.strokeStyle = `rgba(139, 92, 246, ${alpha})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, -padH - 12 + floatBob, 35, 17.5, 0, 0.06 * Math.PI, 0.94 * Math.PI);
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
