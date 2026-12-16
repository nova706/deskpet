import type { PropMount, Vec3 } from "../../contracts/Grid3D";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type PropRenderContext,
} from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { applyWallShear, drawIsoBox, translateIso } from "../../scene/IsoCanvasHelper";
import { ISO_STAGE, isoLocal } from "../../scene/IsoProjection";

export class WallNeonBarProp extends BaseHabitatProp {
    readonly size: Vec3 = { x: 0, y: 3, z: 1 };
    override readonly solid = false;
    override readonly mount: PropMount;
    private tapFlash = 0;

    constructor(
        position: Vec3,
        flipped = false,
        private readonly neonColor: string = PROP_PALETTE.CYAN,
    ) {
        super(position, flipped);
        this.mount = this.flipped ? "WALL_LEFT" : "WALL_RIGHT";
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    getLightSource(timeSec: number, isFocused: boolean): AtmosphereLightSource {
        const flicker = 0.9 + 0.1 * Math.sin(timeSec * 3.1 + (this.flipped ? 0 : 1.7));
        const center = this.getWorldCenter();
        return {
            x: center.x + (this.flipped ? 0 : 1.4),
            y: center.y + (this.flipped ? 1.4 : 0),
            z: 0,
            color: this.neonColor,
            radius: isFocused ? 115 : 88,
            intensity: (isFocused ? 0.85 : 0.45) * flicker + this.tapFlash * 0.4,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);
        const zPx = ISO_STAGE.BLOCK_Z_PX;

        const flicker = 0.88 + 0.12 * Math.sin(timeSec * 3.1 + (this.flipped ? 0 : 1.7));
        const intensity = Math.min(1, (isFocused ? 1 : flicker) + this.tapFlash * 0.3);

        // 1. Soft Wall Ambient Light Wash Behind the Fixture (canonical RIGHT wall)
        ctx.save();
        applyWallShear(ctx, "RIGHT", 0, -0.35 * zPx);
        const wash = ctx.createRadialGradient(0, 0, 6, 0, 0, 82);
        wash.addColorStop(0, this.neonColor);
        wash.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.22 * intensity;
        ctx.fillStyle = wash;
        ctx.beginPath();
        ctx.ellipse(0, 0, 82, 36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 2. 3D Extruded Backplate Housing Rail (mounted flush on x = 0 wall)
        drawIsoBox(ctx, 0.22, 2.6, 0.62, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.4,
        });

        // 3. Heavy Chamfered End-Cap Brackets + Clamps jutting out from the rail
        for (const capY of [-1.14, 1.14]) {
            ctx.save();
            translateIso(ctx, 0.06, capY, 0.05);
            drawIsoBox(ctx, 0.38, 0.34, 0.72, {
                top: PROP_PALETTE.BODY_LIGHT,
                left: PROP_PALETTE.BODY_MID,
                right: PROP_PALETTE.BODY_DARK,
                stroke: PROP_PALETTE.STROKE,
                strokeWidth: 1.4,
            });
            ctx.restore();
        }

        // 4. Suspended 3D Neon Glass Tube & Glowing Core
        const tubeStart = isoLocal(0.22, -0.98, 0.31);
        const tubeEnd = isoLocal(0.22, 0.98, 0.31);

        ctx.save();
        ctx.lineCap = "round";

        ctx.globalAlpha = intensity;
        ctx.strokeStyle = this.neonColor;
        ctx.shadowColor = this.neonColor;
        ctx.shadowBlur = 14 + this.tapFlash * 8;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(tubeStart.x, tubeStart.y);
        ctx.lineTo(tubeEnd.x, tubeEnd.y);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#f0f9ff";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(tubeStart.x, tubeStart.y);
        ctx.lineTo(tubeEnd.x, tubeEnd.y);
        ctx.stroke();

        // 5. Sleek Power Conduit Loop from Outer Bracket into Wall
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = "#0a0f1c";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tubeStart.x, tubeStart.y + 3);
        ctx.quadraticCurveTo(
            tubeStart.x - 8,
            tubeStart.y + 18,
            tubeStart.x - 2,
            tubeStart.y + 24,
        );
        ctx.stroke();

        ctx.restore();
    }
}
