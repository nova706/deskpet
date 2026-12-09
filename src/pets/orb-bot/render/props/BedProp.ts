import { CoreActivity } from "../../../../core/contracts/Activity";
import { ActivityChoreography } from "../OrbActivityChoreographer";
import { PROP_PALETTE, PropInteractionContext, type HabitatProp, type PropRenderContext } from "./HabitatProp";

export class BedProp implements HabitatProp {
    public readonly frontShellZ: number;
    private particleTimer: number = 0;

    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) {
        // Front magnetic ring renders over the orb when docked inside
        this.frontShellZ = z + 0.05;
    }

    enterInteraction(): void {
        this.particleTimer = 1.6;
    }

    updateInteraction(ctx: PropInteractionContext): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.9;
            particleToSpawn = { symbol: "✦", color: "#8b5cf6" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.0) * 2.2,
            roll: Math.sin(ctx.phase * 1.3) * 0.05,
            breathScale: Math.sin(ctx.phase * 2.0) * 0.02,
            squash: 0,
            eyeOverride: "LOVE_SQUINT",
            particleToSpawn,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        const sway = Math.sin(timeSec * 1.4) * (isSleeping ? 0.03 : 0.01);

        ctx.save();
        ctx.rotate(sway);

        // Ceiling mount flange at y = 0 (projected onto ceiling y = -1.0)
        ctx.fillStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-28, 0, 56, 12, 4);
        ctx.fill();
        ctx.stroke();

        // Telescoping suspension strut
        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.fillRect(-7, 12, 14, 58);
        ctx.strokeRect(-7, 12, 14, 58);

        // Upper docking collar & curved magnetic arms
        ctx.fillStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.strokeStyle = isSleeping ? PROP_PALETTE.VIOLET : PROP_PALETTE.STROKE;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-36, 66, 72, 16, 8);
        ctx.fill();
        ctx.stroke();

        // Left & right C-clamp arms framing the orb docking bay (centered around y = 132)
        ctx.strokeStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 134, 58, Math.PI * 0.78, Math.PI * 1.22);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 134, 58, -Math.PI * 0.22, Math.PI * 0.22);
        ctx.stroke();

        // Thin neon accent along the clamp arms
        ctx.strokeStyle = isSleeping ? PROP_PALETTE.VIOLET : PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 134, 58, Math.PI * 0.8, Math.PI * 1.2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 134, 58, -Math.PI * 0.2, Math.PI * 0.2);
        ctx.stroke();

        // Soft stasis halo behind the orb
        const pulse = isSleeping ? 0.32 + 0.14 * Math.sin(timeSec * 2.2) : 0.1;
        const halo = ctx.createRadialGradient(0, 134, 8, 0, 134, 62);
        halo.addColorStop(0, `rgba(139, 92, 246, ${pulse})`);
        halo.addColorStop(1, "rgba(139, 92, 246, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 134, 62, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    drawForegroundLayer(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const isSleeping = isFocused && renderCtx.activity === CoreActivity.SLEEPING;
        const pulse = isSleeping ? 0.78 + 0.2 * Math.sin(timeSec * 2.4) : 0.28;

        // Foreground magnetic containment ring across the docked orb
        ctx.strokeStyle = `rgba(139, 92, 246, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 134, 54, 14, 0, 0, Math.PI);
        ctx.stroke();
    }
}
