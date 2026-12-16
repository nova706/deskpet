import type { PropMount, Vec3 } from "../../contracts/Grid3D";
import { PROP_PALETTE, type PropRenderContext } from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { drawIsoDiamond } from "../../scene/IsoCanvasHelper";
import { computeIsoDepth } from "../../scene/IsoProjection";

export class CircuitRugProp extends BaseHabitatProp {
    readonly size: Vec3 = { x: 4, y: 4, z: 0 };
    override readonly mount: PropMount = "FLOOR";
    override readonly solid = false;
    private tapFlash = 0;

    constructor(position: Vec3) {
        super(position);
    }

    override getDepth(): number {
        return computeIsoDepth(this.getWorldCenter()) - 100;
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
        const glow = Math.min(1, 0.35 + 0.15 * Math.sin(timeSec * 2) + this.tapFlash * 0.65 + (isFocused ? 0.3 : 0));

        // Base dark woven mat matching 4x4 block footprint
        drawIsoDiamond(ctx, 4.0, 4.0, "#0c1426", "#233454", 1.8);
        drawIsoDiamond(ctx, 3.6, 3.6, "#101b33", `rgba(56, 189, 248, ${0.22 + glow * 0.35})`, 1.4);

        // Glowing PCB Circuit Traces in 12x12 isometric space (30 x 15 px per block)
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.32 + glow * 0.45})`;
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        const traces: ReadonlyArray<ReadonlyArray<{ readonly x: number; readonly y: number }>> = [
            [{ x: -82, y: -8 }, { x: -54, y: -8 }, { x: -32, y: -8 }, { x: -18, y: -16 }],
            [{ x: -76, y: 10 }, { x: -48, y: 10 }, { x: -30, y: 18 }, { x: -12, y: 18 }],
            [{ x: 82, y: -8 }, { x: 52, y: -8 }, { x: 34, y: -18 }, { x: 14, y: -18 }],
            [{ x: 76, y: 12 }, { x: 44, y: 12 }, { x: 28, y: 20 }, { x: 10, y: 20 }],
            [{ x: -18, y: -32 }, { x: -18, y: -20 }, { x: 0, y: -12 }],
            [{ x: 18, y: 32 }, { x: 18, y: 20 }, { x: 0, y: 12 }],
        ];

        for (const path of traces) {
            ctx.beginPath();
            path.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
            ctx.stroke();

            const end = path[path.length - 1];
            ctx.fillStyle = `rgba(52, 211, 153, ${0.45 + glow * 0.5})`;
            ctx.beginPath();
            ctx.arc(end.x, end.y, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }

        // Central glowing cyber-emblem ring
        ctx.strokeStyle = `rgba(139, 92, 246, ${0.4 + glow * 0.45})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = PROP_PALETTE.CYAN;
        ctx.globalAlpha = 0.25 + glow * 0.45;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}
