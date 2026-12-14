import { 
    BaseHabitatProp, 
    IsoPlacement, 
    PropInteractionView, 
    PropRenderContext, 
    PROP_PALETTE 
} from "../core/contracts/HabitatProp";
import { drawIsoDiamond, drawIsoBox, translateIso } from "../core/habitat/IsoCanvasHelper";
import { ISO_STAGE, isoLocal } from "../core/habitat/IsoProjection";
import { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class CyberPlanterProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 0.78, spanY: 0.78, heightZ: 1.35 };
    private tapFlash = 0;

    constructor(placement: IsoPlacement) {
        super({
            inspectOffset: { dgx: -0.9, dgy: 0.9, dgz: 0.55 },
            useOffset: { dgx: -0.75, dgy: 0.75, dgz: 0.55 },
            ...placement,
        });
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        return {
            bounceY: Math.sin(ctx.phase * 2.4) * 2.0,
            roll: Math.sin(ctx.phase * 1.5) * 0.05,
            breathScale: 0,
            squash: 0,
            eyeOverride: "CURIOUS",
            particleToSpawn: null,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);
        const zPx = ISO_STAGE.TILE_HALF_H * 2;
        const sway = Math.sin(timeSec * 1.8) * 3 + this.tapFlash * Math.sin(timeSec * 18) * 4;

        // 1. Isometric floor shadow
        ctx.save();
        ctx.translate(2, 3);
        drawIsoDiamond(ctx, 0.88, 0.88, "rgba(0, 0, 0, 0.42)");
        ctx.restore();

        // 2. Tapered Isometric Pot Base (z: 0 -> 0.56)
        drawIsoBox(ctx, 0.68, 0.68, 0.56, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // Glowing mint/cyan trim band around pot
        const rimL = isoLocal(-0.34, 0.34, 0.44);
        const rimF = isoLocal(0.34, 0.34, 0.44);
        const rimR = isoLocal(0.34, -0.34, 0.44);
        ctx.strokeStyle = isFocused || this.tapFlash > 0.1 ? PROP_PALETTE.MINT : "rgba(52, 211, 153, 0.55)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(rimL.x, rimL.y);
        ctx.lineTo(rimF.x, rimF.y);
        ctx.lineTo(rimR.x, rimR.y);
        ctx.stroke();

        // Dark soil bed on top
        ctx.save();
        translateIso(ctx, 0, 0, 0.56);
        drawIsoDiamond(ctx, 0.54, 0.54, "#070c17");
        ctx.restore();

        // 3. Layered Bioluminescent Cyber-Fronds
        const baseY = -0.58 * zPx;
        const fronds = [
            { tipX: -26 + sway * 0.8, tipY: baseY - 34, ctrlX: -16, ctrlY: baseY - 26, color: "#0d9488", vein: PROP_PALETTE.MINT },
            { tipX: 28 + sway * 0.9, tipY: baseY - 30, ctrlX: 18, ctrlY: baseY - 24, color: "#0f766e", vein: PROP_PALETTE.CYAN },
            { tipX: -12 + sway * 1.1, tipY: baseY - 52, ctrlX: -14, ctrlY: baseY - 32, color: "#14b8a6", vein: PROP_PALETTE.MINT },
            { tipX: 14 + sway * 1.0, tipY: baseY - 48, ctrlX: 14, ctrlY: baseY - 30, color: "#0d9488", vein: PROP_PALETTE.CYAN },
            { tipX: 2 + sway * 1.2, tipY: baseY - 60, ctrlX: -4, ctrlY: baseY - 38, color: "#2dd4bf", vein: "#e0f2fe" },
        ];

        for (const f of fronds) {
            ctx.save();
            ctx.fillStyle = f.color;
            ctx.strokeStyle = "#082f49";
            ctx.lineWidth = 1.2;

            ctx.beginPath();
            ctx.moveTo(0, baseY);
            ctx.quadraticCurveTo(f.ctrlX - 7, f.ctrlY, f.tipX, f.tipY);
            ctx.quadraticCurveTo(f.ctrlX + 7, f.ctrlY + 4, 0, baseY);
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
