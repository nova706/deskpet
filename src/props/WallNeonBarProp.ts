import { 
    AtmosphereLightSource, 
    BaseHabitatProp, 
    IsoPlacement, 
    PROP_PALETTE, 
    PropRenderContext 
} from "../core/contracts/HabitatProp";
import { drawIsoBox } from "../core/habitat/IsoCanvasHelper";
import { ISO_STAGE } from "../core/habitat/IsoProjection";
import { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class WallNeonBarProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 1.65, spanY: 0.24, heightZ: 0.35 };
    private tapFlash = 0;

    constructor(
        placement: IsoPlacement,
        private readonly wallSide: "LEFT" | "RIGHT",
        private readonly neonColor: string = PROP_PALETTE.CYAN,
    ) {
        super({
            inspectOffset:
                wallSide === "LEFT"
                    ? { dgx: 0, dgy: 1.25, dgz: -1.1 }
                    : { dgx: 1.25, dgy: 0, dgz: -1.1 },
            useOffset:
                wallSide === "LEFT"
                    ? { dgx: 0, dgy: 1.05, dgz: -1.1 }
                    : { dgx: 1.05, dgy: 0, dgz: -1.1 },
            ...placement,
        });
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    getLightSource(_timeSec: number, isFocused: boolean): AtmosphereLightSource {
        return {
            gx: this.wallSide === "LEFT" ? this.gx : this.gx + 0.85,
            gy: this.wallSide === "LEFT" ? this.gy + 0.85 : this.gy,
            gz: 0,
            color: this.neonColor,
            radius: 135,
            intensity: (isFocused ? 0.9 : 0.48) + this.tapFlash * 0.5,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);
        const hw = ISO_STAGE.TILE_HALF_W;
        const hh = ISO_STAGE.TILE_HALF_H;
        const zPx = hh * 2;

        const flicker = 0.88 + 0.12 * Math.sin(timeSec * 3.1 + (this.wallSide === "LEFT" ? 0 : 1.7));
        const intensity = Math.min(1, (isFocused ? 1 : flicker) + this.tapFlash * 0.3);

        const isLeft = this.wallSide === "LEFT";
        const spanX = isLeft ? 1.55 : 0.14;
        const spanY = isLeft ? 0.14 : 1.55;

        // 1. Soft Wall Ambient Light Wash Behind the Fixture
        ctx.save();
        if (isLeft) {
            ctx.transform(1, 0.5, 0, 1, 0, -0.12 * zPx);
        } else {
            ctx.transform(1, -0.5, 0, 1, 0, -0.12 * zPx);
        }
        const wash = ctx.createRadialGradient(0, 0, 6, 0, 0, 74);
        wash.addColorStop(0, this.neonColor);
        wash.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.22 * intensity;
        ctx.fillStyle = wash;
        ctx.beginPath();
        ctx.ellipse(0, 0, 74, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 2. 3D Extruded Backplate Housing Rail (mounted flush on the wall)
        drawIsoBox(ctx, spanX, spanY, 0.22, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.4,
        });

        // 3. Heavy Chamfered End-Cap Brackets + Clamps jutting out from the rail
        const capPositions = isLeft
            ? [
                  { gx: -0.68, gy: 0.04 },
                  { gx: 0.68, gy: 0.04 },
              ]
            : [
                  { gx: 0.04, gy: -0.68 },
                  { gx: 0.04, gy: 0.68 },
              ];

        for (const cap of capPositions) {
            ctx.save();
            ctx.translate((cap.gx - cap.gy) * hw, (cap.gx + cap.gy) * hh - 0.02 * zPx);
            drawIsoBox(ctx, isLeft ? 0.22 : 0.24, isLeft ? 0.24 : 0.22, 0.26, {
                top: PROP_PALETTE.BODY_LIGHT,
                left: PROP_PALETTE.BODY_MID,
                right: PROP_PALETTE.BODY_DARK,
                stroke: PROP_PALETTE.STROKE,
                strokeWidth: 1.4,
            });
            ctx.restore();
        }

        // 4. Suspended 3D Neon Glass Tube & Glowing Core (offset forward from the backplate)
        const tubeStart = isLeft
            ? { x: (-0.58 - 0.14) * hw, y: (-0.58 + 0.14) * hh - 0.11 * zPx }
            : { x: (0.14 - -0.58) * hw, y: (0.14 + -0.58) * hh - 0.11 * zPx };
        const tubeEnd = isLeft
            ? { x: (0.58 - 0.14) * hw, y: (0.58 + 0.14) * hh - 0.11 * zPx }
            : { x: (0.14 - 0.58) * hw, y: (0.14 + 0.58) * hh - 0.11 * zPx };

        ctx.save();
        ctx.lineCap = "round";

        // Outer neon bloom
        ctx.globalAlpha = intensity;
        ctx.strokeStyle = this.neonColor;
        ctx.shadowColor = this.neonColor;
        ctx.shadowBlur = 14 + this.tapFlash * 8;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(tubeStart.x, tubeStart.y);
        ctx.lineTo(tubeEnd.x, tubeEnd.y);
        ctx.stroke();

        // White-hot inner filament core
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
        const dropAnchor = isLeft ? tubeEnd : tubeStart;
        ctx.beginPath();
        ctx.moveTo(dropAnchor.x, dropAnchor.y + 3);
        ctx.quadraticCurveTo(
            dropAnchor.x + (isLeft ? 8 : -8),
            dropAnchor.y + 18,
            dropAnchor.x + (isLeft ? 2 : -2),
            dropAnchor.y + 24,
        );
        ctx.stroke();

        ctx.restore();
    }
}
