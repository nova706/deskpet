import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import {
    AtmosphereLightSource,
    PROP_PALETTE,
    type HabitatProp,
    type PropInteractionView,
    type PropRenderContext,
} from "../core/contracts/HabitatProp";
import { drawSvgLayers, getCompiledPath, type SvgPathLayer } from "../core/habitat/SvgPathRenderer";

const ARCADE_VIEWBOX = { w: 152, h: 200 } as const;

const ARCADE_BASE_LAYERS: readonly SvgPathLayer[] = [
    // 1. Base kickplate extending deep from right wall (x=140) into room (x=28)
    {
        d: "M 28 166 L 76 192 H 140 V 184 H 76 L 28 158 Z",
        fill: "#090e18",
    },
    // 2. Left-facing lower front panel (coin door)
    {
        d: "M 28 102 L 76 122 V 186 L 28 160 Z",
        fill: "#111a2e",
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },
    // Recessed coin door & glowing return slots
    {
        d: "M 40 118 L 62 128 V 164 L 40 152 Z",
        fill: "#090e18",
        stroke: "#263754",
        strokeWidth: 1.2,
    },
    {
        d: "M 45 129 L 49 131 V 137 L 45 135 Z M 52 132 L 56 134 V 140 L 52 138 Z",
        fill: PROP_PALETTE.AMBER,
    },
    // 3. Protruding control deck (jutting further LEFT into the room)
    {
        d: "M 30 78 L 78 96 L 60 110 L 10 90 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.5,
    },
    {
        d: "M 10 90 L 60 110 V 121 L 10 101 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.5,
    },
    // 4. Recessed CRT monitor bezel housing (deeper profile)
    {
        d: "M 40 30 L 88 39 L 78 96 L 30 78 Z",
        fill: "#0b111e",
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.5,
    },
    // 5. Overhead marquee box + illuminated graphic insert
    {
        d: "M 32 8 L 90 13 L 88 39 L 39 31 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },
    {
        d: "M 36 12 L 85 16.5 L 83.5 35 L 41 28 Z",
        fill: PROP_PALETTE.PINK,
    },
    {
        d: "M 45 18 L 72 20.5 V 23.5 L 45 21 Z M 48 24 L 68 26 V 28.5 L 48 26.5 Z",
        fill: "#090e18",
    },
    // 6. Deep viewer-facing side wall of cabinet (extending right to x=140 against the right wall)
    {
        d: "M 90 13 H 140 V 186 H 76 V 122 L 60 121 V 110 L 78 96 L 88 39 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    // Side-panel speaker vents & geometric cyber stripe decal
    {
        d: "M 102 28 H 128 V 31 H 102 Z M 102 36 H 128 V 39 H 102 Z M 102 44 H 128 V 47 H 102 Z",
        fill: "#0b111e",
    },
    {
        d: "M 96 64 L 132 54 V 96 L 84 114 Z",
        fill: "rgba(56, 189, 248, 0.14)",
    },
    // 7. Joystick dust washer & arcade buttons on control deck
    {
        d: "M 22 88 A 5.5 2.6 0 1 0 33 88 A 5.5 2.6 0 1 0 22 88 Z",
        fill: "#090e18",
    },
    {
        d: "M 41 94 A 3.4 1.7 0 1 0 47.8 94 A 3.4 1.7 0 1 0 41 94 Z",
        fill: PROP_PALETTE.CYAN,
    },
    {
        d: "M 51 98 A 3.4 1.7 0 1 0 57.8 98 A 3.4 1.7 0 1 0 51 98 Z",
        fill: PROP_PALETTE.MINT,
    },
];

const CRT_CLIP_PATH = "M 44 35 L 82 43 L 74 90 L 36 75 Z";
const TMOLDING_PATH = "M 89 14 L 87 39 L 77 96 L 60 110 V 121 L 76 122 V 185";

export class ArcadeProp implements HabitatProp {
    private particleTimer = 1.4;
    public readonly bounds = { w: 144, h: 190, anchorX: 0.5, anchorY: 1.0 };
    public readonly interactionOffset = { dx: -0.25, dy: -0.58, dz: -.2 };
    private tapFlash = 0;

    constructor(
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
        public readonly scale = 1,
    ) { }

    onTap(): void { this.tapFlash = 1; }

    enterInteraction(): void {
        this.particleTimer = 1.4;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 1.6 + Math.random() * 0.8;
            particleToSpawn = { symbol: "★", color: "#f472b6" };
        }

        const beat = Math.abs(Math.sin(ctx.phase * 6.4));
        return {
            bounceY: -beat * 7 * ctx.vitality,
            roll: Math.sin(ctx.phase * 4.8) * 0.08,
            breathScale: 0,
            squash: beat < 0.15 ? 0.35 : 0,
            eyeOverride: "HAPPY_POP",
            particleToSpawn,
        };
    }

    getLightSource(_timeSec: number, isFocused: boolean): AtmosphereLightSource {
        return {
            x: this.x - 0.15,
            y: 1.0,
            z: this.z,
            color: isFocused ? PROP_PALETTE.PINK : PROP_PALETTE.CYAN,
            radius: 75,
            intensity: isFocused ? 0.95 : 0.45 + this.tapFlash * 0.5,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        const targetW = 144;
        const targetH = 190;
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

        const scaleX = targetW / ARCADE_VIEWBOX.w;
        const scaleY = targetH / ARCADE_VIEWBOX.h;

        // 1. Grounded perspective floor shadow matching the cabinet's base footprint
        ctx.save();
        ctx.translate(-targetW * 0.5, -targetH);
        ctx.scale(scaleX, scaleY);
        ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
        ctx.beginPath();
        ctx.moveTo(14, 166);
        ctx.lineTo(74, 198);
        ctx.lineTo(144, 198);
        ctx.lineTo(144, 184);
        ctx.lineTo(36, 156);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // 2. Render declarative SVG path layers
        drawSvgLayers(
            ctx,
            ARCADE_BASE_LAYERS,
            ARCADE_VIEWBOX.w,
            ARCADE_VIEWBOX.h,
            targetW,
            targetH,
            0.5,
            1.0,
        );

        // 3. Dynamic animations inside the exact same SVG viewBox space
        ctx.save();
        ctx.translate(-targetW * 0.5, -targetH);
        ctx.scale(scaleX, scaleY);

        // Animated CRT mini-game + scanlines
        ctx.save();
        ctx.clip(getCompiledPath(CRT_CLIP_PATH));
        ctx.fillStyle = this.tapFlash > 0.05 ? "#132c57" : "#081730";
        ctx.fillRect(35, 34, 48, 57);

        const shipX = 56 + Math.sin(timeSec * 3.4) * 9;
        const invX = 58 + Math.cos(timeSec * 2.1) * 9;
        const laserY = 74 - ((timeSec * 2.8) % 1) * 28;

        ctx.fillStyle = PROP_PALETTE.PINK;
        ctx.fillRect(invX - 3, 44, 6, 4);
        ctx.fillStyle = PROP_PALETTE.CYAN;
        ctx.fillRect(shipX - 3, 75, 6, 3);
        ctx.fillStyle = PROP_PALETTE.MINT;
        ctx.fillRect(shipX - 1, laserY, 2, 4);

        // Glass glare diagonal
        ctx.fillStyle = `rgba(255, 255, 255, ${0.08 + this.tapFlash * 0.14})`;
        ctx.fill(getCompiledPath("M 42 35 L 58 38 L 49 82 L 36 75 Z"));
        ctx.restore();

        // Glowing neon T-molding trim
        const highlight = isFocused || this.tapFlash > 0.15;
        const neon = highlight ? PROP_PALETTE.PINK : PROP_PALETTE.CYAN;
        ctx.save();
        ctx.strokeStyle = neon;
        ctx.lineWidth = 2.2 + this.tapFlash * 1.2;
        ctx.shadowColor = neon;
        ctx.shadowBlur = isFocused ? 10 : 4 + this.tapFlash * 8;
        ctx.stroke(getCompiledPath(TMOLDING_PATH));
        ctx.restore();

        // Animated ball-top joystick
        const stickTilt = isFocused || this.tapFlash > 0.05 ? Math.sin(timeSec * 9) * 3.5 : 0;
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(27.5, 88);
        ctx.lineTo(25.5 + stickTilt, 77);
        ctx.stroke();

        ctx.fillStyle = PROP_PALETTE.PINK;
        ctx.beginPath();
        ctx.arc(25.5 + stickTilt, 76, 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}
