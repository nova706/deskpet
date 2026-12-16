import type { Vec3 } from "../../contracts/Grid3D";
import { PROP_PALETTE, type PropRenderContext } from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { drawIsoBox, drawIsoDiamond, drawIsoFaceInset } from "../../scene/IsoCanvasHelper";
import { isoLocal } from "../../scene/IsoProjection";

export class CyberServerRackProp extends BaseHabitatProp {
    readonly size: Vec3 = { x: 1, y: 1, z: 6 };
    private tapFlash = 0;

    constructor(position: Vec3) {
        super(position);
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

        // 1. Floor Shadow (1x1 block)
        ctx.save();
        ctx.translate(2, 3);
        drawIsoDiamond(ctx, 1.05, 1.05, "rgba(0, 0, 0, 0.45)");
        ctx.restore();

        // 2. Main Server Tower Chassis (0.92 x 0.92 x 5.8 blocks)
        drawIsoBox(ctx, 0.92, 0.92, 5.8, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#10182b",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // 3. Recessed Louver Vent Panels on Both Front Faces
        drawIsoFaceInset(ctx, "LEFT", 0.465, -0.30, 0.30, 0.5, 2.3, {
            fill: "#0b1221",
            stroke: "#263754",
            ventCount: 5,
            ventColor: "#060a12",
        });
        drawIsoFaceInset(ctx, "RIGHT", 0.465, -0.30, 0.30, 0.5, 2.3, {
            fill: "#090f1c",
            stroke: "#263754",
            ventCount: 5,
            ventColor: "#050810",
        });

        // 4. Upper Blade-Server Bays with Blinking Cyan/Violet LEDs
        drawIsoFaceInset(ctx, "LEFT", 0.465, -0.32, 0.32, 2.7, 5.3, {
            fill: "#090f1c",
            stroke: isFocused || this.tapFlash > 0.1 ? PROP_PALETTE.CYAN : "#2c4166",
        });

        for (let blade = 0; blade < 5; blade++) {
            const z = 3.05 + blade * 0.48;
            const active = Math.sin(timeSec * (4 + blade * 0.9) + blade * 2.1) > -0.1 || this.tapFlash > 0.2;
            const led = isoLocal(-0.18, 0.47, z);

            ctx.fillStyle = active
                ? blade % 2 === 0
                    ? PROP_PALETTE.CYAN
                    : PROP_PALETTE.VIOLET
                : "#1e293b";
            ctx.fillRect(led.x - 2, led.y - 1.5, 4, 3);
        }

        // Top glowing status trim
        const topL = isoLocal(-0.46, 0.46, 5.8);
        const topF = isoLocal(0.46, 0.46, 5.8);
        const topR = isoLocal(0.46, -0.46, 5.8);
        ctx.strokeStyle = isFocused || this.tapFlash > 0.1 ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(topL.x, topL.y);
        ctx.lineTo(topF.x, topF.y);
        ctx.lineTo(topR.x, topR.y);
        ctx.stroke();
    }
}
