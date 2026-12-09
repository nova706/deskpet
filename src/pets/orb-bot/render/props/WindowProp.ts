import { ActivityChoreography } from "../OrbActivityChoreographer";
import { PROP_PALETTE, PropInteractionContext, type HabitatProp, type PropRenderContext } from "./HabitatProp";

export class WindowProp implements HabitatProp {
    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) {}

    updateInteraction(ctx: PropInteractionContext): ActivityChoreography {
        const gazeDrift = Math.sin(ctx.phase * 0.9) * 0.16;
        ctx.navigator.lookAt(
            ctx.baseLookAt.yaw + gazeDrift,
            ctx.baseLookAt.pitch + Math.cos(ctx.phase * 0.7) * 0.06,
        );

        return {
            bounceY: Math.sin(ctx.phase * 1.8) * 1.8,
            roll: Math.sin(ctx.phase * 1.1) * 0.04,
            breathScale: 0,
            squash: 0,
            eyeOverride: ctx.mode === "VERIFY" ? "CURIOUS" : null,
            particleToSpawn: null,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        const w = 240;
        const h = 156;
        const x = -w / 2;
        const y = -h / 2;

        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.strokeStyle = isFocused ? PROP_PALETTE.CYAN : PROP_PALETTE.STROKE;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(x - 10, y - 10, w + 20, h + 20, 12);
        ctx.fill();
        ctx.stroke();

        // Inner window sill depth
        ctx.strokeStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 3, y - 3, w + 6, h + 6);

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 6);
        ctx.clip();

        const sky = ctx.createLinearGradient(0, y, 0, y + h);
        sky.addColorStop(0, "#060a14");
        sky.addColorStop(1, "#142647");
        ctx.fillStyle = sky;
        ctx.fillRect(x, y, w, h);

        // Twinkling stars
        ctx.fillStyle = "rgba(226, 242, 255, 0.8)";
        const stars = [
            [-92, -52], [-54, -62], [-12, -44], [34, -58], [82, -48],
            [62, -22], [-72, -24], [12, -26], [96, -28],
        ];
        for (let i = 0; i < stars.length; i++) {
            ctx.globalAlpha = 0.35 + 0.65 * Math.sin(timeSec * 2.5 + i * 1.7);
            ctx.fillRect(stars[i][0], stars[i][1], 3, 3);
        }
        ctx.globalAlpha = 1;

        // City skyline silhouettes
        const buildings = [
            { bx: -116, bw: 36, bh: 68, lit: true },
            { bx: -76, bw: 44, bh: 96, lit: true },
            { bx: -28, bw: 34, bh: 58, lit: false },
            { bx: 10, bw: 48, bh: 86, lit: true },
            { bx: 62, bw: 42, bh: 66, lit: true },
            { bx: 106, bw: 24, bh: 48, lit: false },
        ];
        for (const b of buildings) {
            ctx.fillStyle = "#0b1324";
            ctx.fillRect(b.bx, y + h - b.bh, b.bw, b.bh);
            if (b.lit) {
                ctx.fillStyle = "rgba(56, 189, 248, 0.38)";
                ctx.fillRect(b.bx + 8, y + h - b.bh + 12, 4, 4);
                ctx.fillRect(b.bx + 20, y + h - b.bh + 24, 4, 4);
                ctx.fillRect(b.bx + 10, y + h - b.bh + 38, 4, 4);
            }
        }

        // Falling rain streaks
        ctx.strokeStyle = "rgba(148, 210, 255, 0.24)";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 9; i++) {
            const rx = x + ((i * 31 + timeSec * 26) % w);
            const ry = y + ((i * 23 + timeSec * 85) % h);
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 6, ry + 14);
            ctx.stroke();
        }

        ctx.restore();
    }
}
