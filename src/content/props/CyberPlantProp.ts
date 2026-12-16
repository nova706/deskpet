import type { Vec3 } from "../../contracts/Grid3D";
import { PROP_PALETTE, type PropRenderContext } from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { drawIsoBox, drawIsoDiamond, translateIso } from "../../scene/IsoCanvasHelper";
import { ISO_STAGE, isoLocal } from "../../scene/IsoProjection";

export class CyberPlanterProp extends BaseHabitatProp {
    readonly size: Vec3 = { x: 1, y: 1, z: 4 };
    private tapFlash = 0;

    constructor(position: Vec3, flipped: boolean = false) {
        super(position, flipped);
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    override getLookTarget(): Vec3 {
        const center = this.getWorldCenter();
        return { x: center.x, y: center.y, z: 1.65 };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);
        const zPx = ISO_STAGE.BLOCK_Z_PX;
        const sway = Math.sin(timeSec * 1.8) * 3 + this.tapFlash * Math.sin(timeSec * 18) * 4;

        // 1. Isometric floor shadow
        ctx.save();
        ctx.translate(2, 3);
        drawIsoDiamond(ctx, 1.05, 1.05, "rgba(0, 0, 0, 0.42)");
        ctx.restore();

        // 2. Tapered Isometric Pot Base (z: 0 -> 1.6 blocks)
        drawIsoBox(ctx, 0.88, 0.88, 1.6, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // Glowing mint/cyan trim band around pot
        const rimL = isoLocal(-0.44, 0.44, 1.25);
        const rimF = isoLocal(0.44, 0.44, 1.25);
        const rimR = isoLocal(0.44, -0.44, 1.25);
        ctx.strokeStyle = isFocused || this.tapFlash > 0.1 ? PROP_PALETTE.MINT : "rgba(52, 211, 153, 0.55)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(rimL.x, rimL.y);
        ctx.lineTo(rimF.x, rimF.y);
        ctx.lineTo(rimR.x, rimR.y);
        ctx.stroke();

        // Dark soil bed on top
        ctx.save();
        translateIso(ctx, 0, 0, 1.6);
        drawIsoDiamond(ctx, 0.72, 0.72, "#070c17");
        ctx.restore();

        // 3. Layered Bioluminescent Cyber-Fronds
        const baseY = -1.65 * zPx;
        const fronds = [
            { tipX: -24 + sway * 0.8, tipY: baseY - 30, ctrlX: -14, ctrlY: baseY - 22, color: "#0d9488", vein: PROP_PALETTE.MINT },
            { tipX: 25 + sway * 0.9, tipY: baseY - 26, ctrlX: 16, ctrlY: baseY - 20, color: "#0f766e", vein: PROP_PALETTE.CYAN },
            { tipX: -10 + sway * 1.1, tipY: baseY - 46, ctrlX: -12, ctrlY: baseY - 28, color: "#14b8a6", vein: PROP_PALETTE.MINT },
            { tipX: 12 + sway * 1.0, tipY: baseY - 42, ctrlX: 12, ctrlY: baseY - 26, color: "#0d9488", vein: PROP_PALETTE.CYAN },
            { tipX: 2 + sway * 1.2, tipY: baseY - 52, ctrlX: -4, ctrlY: baseY - 34, color: "#2dd4bf", vein: "#e0f2fe" },
        ];

        for (const f of fronds) {
            ctx.save();
            ctx.fillStyle = f.color;
            ctx.strokeStyle = "#082f49";
            ctx.lineWidth = 1.2;

            ctx.beginPath();
            ctx.moveTo(0, baseY);
            ctx.quadraticCurveTo(f.ctrlX - 6, f.ctrlY, f.tipX, f.tipY);
            ctx.quadraticCurveTo(f.ctrlX + 6, f.ctrlY + 4, 0, baseY);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Glowing bioluminescent center leaf vein
            ctx.strokeStyle = f.vein;
            ctx.lineWidth = 1.1;
            ctx.globalAlpha = 0.75 + this.tapFlash * 0.25;
            ctx.beginPath();
            ctx.moveTo(0, baseY - 2);
            ctx.quadraticCurveTo(f.ctrlX, f.ctrlY + 2, f.tipX * 0.92, f.tipY + 3);
            ctx.stroke();
            ctx.restore();
        }
    }
}
