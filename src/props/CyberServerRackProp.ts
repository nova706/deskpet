import { BaseHabitatProp, IsoPlacement, PropRenderContext, PROP_PALETTE } from "../core/contracts/HabitatProp";
import { drawIsoDiamond, drawIsoBox, drawIsoFaceInset } from "../core/habitat/IsoCanvasHelper";
import { isoLocal } from "../core/habitat/IsoProjection";
import { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class CyberServerRackProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 0.72, spanY: 0.72, heightZ: 2.15 };
    private tapFlash = 0;

    constructor(placement: IsoPlacement) {
        super({
            inspectOffset: { dgx: 1.05, dgy: 1.05, dgz: 0.65 },
            useOffset: { dgx: 0.95, dgy: 0.95, dgz: 0.65 },
            ...placement,
        });
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

        // 1. Floor Shadow
        ctx.save();
        ctx.translate(2, 3);
        drawIsoDiamond(ctx, 0.82, 0.82, "rgba(0, 0, 0, 0.45)");
        ctx.restore();

        // 2. Main Server Tower Chassis (z: 0 -> 2.05)
        drawIsoBox(ctx, 0.68, 0.68, 2.05, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#10182b",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // 3. Recessed Louver Vent Panels on Both Front Faces
        drawIsoFaceInset(ctx, "LEFT", 0.345, -0.22, 0.22, 0.18, 0.82, {
            fill: "#0b1221",
            stroke: "#263754",
            ventCount: 5,
            ventColor: "#060a12",
        });
        drawIsoFaceInset(ctx, "RIGHT", 0.345, -0.22, 0.22, 0.18, 0.82, {
            fill: "#090f1c",
            stroke: "#263754",
            ventCount: 5,
            ventColor: "#050810",
        });

        // 4. Upper Blade-Server Bays with Blinking Cyan/Violet LEDs
        drawIsoFaceInset(ctx, "LEFT", 0.345, -0.24, 0.24, 0.96, 1.88, {
            fill: "#090f1c",
            stroke: isFocused || this.tapFlash > 0.1 ? PROP_PALETTE.CYAN : "#2c4166",
        });

        for (let blade = 0; blade < 5; blade++) {
            const gz = 1.08 + blade * 0.17;
            const active = Math.sin(timeSec * (4 + blade * 0.9) + blade * 2.1) > -0.1 || this.tapFlash > 0.2;
            const led = isoLocal(-0.14, 0.35, gz);

            ctx.fillStyle = active
                ? blade % 2 === 0
                    ? PROP_PALETTE.CYAN
                    : PROP_PALETTE.VIOLET
                : "#1e293b";
            ctx.fillRect(led.x - 2, led.y - 1.5, 4, 3);
        }

        // Top glowing status trim
        const topL = isoLocal(-0.34, 0.34, 2.05);
        const topF = isoLocal(0.34, 0.34, 2.05);
        const topR = isoLocal(0.34, -0.34, 2.05);
        ctx.strokeStyle = isFocused || this.tapFlash > 0.1 ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(topL.x, topL.y);
        ctx.lineTo(topF.x, topF.y);
        ctx.lineTo(topR.x, topR.y);
        ctx.stroke();
    }
}
