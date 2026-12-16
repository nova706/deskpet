import type { PropMount, Vec3 } from "../../contracts/Grid3D";
import { PROP_PALETTE, type PropRenderContext } from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { drawIsoBox, drawIsoVerticalQuad } from "../../scene/IsoCanvasHelper";

export class WallDiagnosticScreenProp extends BaseHabitatProp {
    readonly size: Vec3 = { x: 0, y: 2, z: 3 };
    override readonly solid = false;
    override readonly mount: PropMount;
    private tapFlash = 0;

    constructor(position: Vec3, flipped = false) {
        super(position, flipped);
        this.mount = this.flipped ? "WALL_LEFT" : "WALL_RIGHT";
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

        // 1. Extruded Monitor Bezel Housing (canonical x = 0 wall, facing +x)
        drawIsoBox(ctx, 0.24, 2.1, 2.5, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // 2. Recessed Screen Quad on +x Front Face
        drawIsoVerticalQuad(
            ctx,
            0.13,
            -0.88,
            0.13,
            0.88,
            0.38,
            2.15,
            {
                fill: this.tapFlash > 0.1 ? "#0e2242" : "#071021",
                stroke: isFocused || this.tapFlash > 0.1 ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.55)",
                lineWidth: 1.4,
            },
            (pt) => {
                // Live ECG / Telemetry Waveform
                ctx.strokeStyle = PROP_PALETTE.MINT;
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                for (let i = 0; i <= 24; i++) {
                    const u = 0.06 + (i / 24) * 0.58;
                    const pulse = Math.sin(u * 18 - timeSec * 5) * Math.exp(-Math.pow((u - 0.35) * 5, 2));
                    const v = 0.36 + pulse * 0.24;
                    const p = pt(u, v);
                    if (i === 0) ctx.moveTo(p.x, p.y);
                    else ctx.lineTo(p.x, p.y);
                }
                ctx.stroke();

                // Animated Status Bars on Right Side of Screen
                for (let row = 0; row < 3; row++) {
                    const v = 0.24 + row * 0.18;
                    const fillU = 0.70 + 0.22 * Math.abs(Math.sin(timeSec * 1.8 + row * 1.4));
                    const a = pt(0.70, v);
                    const b = pt(fillU, v);
                    ctx.strokeStyle = row === 1 ? PROP_PALETTE.PINK : PROP_PALETTE.CYAN;
                    ctx.lineWidth = 2.4;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                }

                // Bottom Grid Telemetry Blocks
                for (let col = 0; col < 5; col++) {
                    const u0 = 0.08 + col * 0.17;
                    const u1 = u0 + 0.11;
                    const active = Math.sin(timeSec * 3 + col * 1.7) > 0;
                    const b0 = pt(u0, 0.72);
                    const b1 = pt(u1, 0.72);
                    const b2 = pt(u1, 0.86);
                    const b3 = pt(u0, 0.86);
                    ctx.fillStyle = active ? "rgba(56, 189, 248, 0.55)" : "rgba(56, 189, 248, 0.14)";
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
    }
}
