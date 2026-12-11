import {
    BaseHabitatProp,
    PROP_PALETTE,
    type IsoPlacement,
    type PropRenderContext,
} from "../core/contracts/HabitatProp";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

/**
 * 1. Flat 2:1 Isometric Circuit-Trace Floor Rug (draws under all props & pets)
 */
export class CircuitRugProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 2.6, spanY: 2.6, heightZ: 0 };
    private tapFlash = 0;

    constructor(placement: IsoPlacement) {
        super({
            inspectOffset: { dgx: 1.1, dgy: 1.1, dgz: 0.55 },
            useOffset: { dgx: 0.0, dgy: 0.0, dgz: 0.55 },
            ...placement,
        });
    }

    getDepth(): number {
        // Always renders flush on the floor beneath all furniture and pets
        return -10;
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
        this.tapFlash = Math.max(0, this.tapFlash - 0.04);
        const rx = 112;
        const ry = 56; // Exact 2:1 isometric ratio

        ctx.save();

        // Outer dark woven mat base
        ctx.fillStyle = "#0e1526";
        ctx.strokeStyle = "#243554";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner recessed border ring
        const pulse = (isFocused ? 0.55 : 0.28) + this.tapFlash * 0.45 + Math.sin(timeSec * 2) * 0.05;
        ctx.strokeStyle = `rgba(56, 189, 248, ${Math.min(1, pulse)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx - 10, ry - 5, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Isometric PCB circuit traces inside the rug
        ctx.strokeStyle = `rgba(139, 92, 246, ${Math.min(0.85, 0.24 + this.tapFlash * 0.4)})`;
        ctx.lineWidth = 1.3;
        const traces: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
            [[-68, -6], [-42, -19], [-18, -19]],
            [[68, 6], [42, 19], [18, 19]],
            [[-52, 16], [-26, 29], [0, 29]],
            [[52, -16], [26, -29], [0, -29]],
        ];

        for (const path of traces) {
            ctx.beginPath();
            path.forEach(([px, py], idx) => {
                if (idx === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            });
            ctx.stroke();

            // Solder pad node at trace end
            const [endX, endY] = path[path.length - 1];
            ctx.fillStyle = PROP_PALETTE.CYAN;
            ctx.beginPath();
            ctx.ellipse(endX, endY, 3, 1.5, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }
}
