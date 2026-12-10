import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import {
    AtmosphereLightSource,
    PROP_PALETTE,
    type HabitatProp,
    type PropInteractionContext,
    type PropRenderContext,
} from "../pets/orb-bot/render/props/HabitatProp";
import { drawSvgLayers, getCompiledPath, type SvgPathLayer } from "../core/habitat/SvgPathRenderer";

const ARCADE_VIEWBOX = { w: 120, h: 200 } as const;

const ARCADE_BASE_LAYERS: readonly SvgPathLayer[] = [
    // 1. Base kickplate: left-facing front edge slopes DOWN-AND-RIGHT ((36,166)->(72,192)) along the floor grid;
    //    side edge runs horizontally ((72,192)->(106,192)) to the right wall
    {
        d: "M 36 166 L 72 192 H 106 V 184 H 72 L 36 158 Z",
        fill: "#090e18",
    },
    // 2. Left-facing lower front panel (coin door) — angled along the down-right floor line, facing LEFT into room
    {
        d: "M 36 102 L 72 120 V 186 L 36 160 Z",
        fill: "#111a2e",
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },
    // Recessed coin door & glowing return slots (foreshortened on left-facing front)
    {
        d: "M 46 118 L 62 126 V 162 L 46 152 Z",
        fill: "#090e18",
        stroke: "#263754",
        strokeWidth: 1.2,
    },
    {
        d: "M 50 129 L 53 130.5 V 136.5 L 50 135 Z M 55 131.5 L 58 133 V 139 L 55 137.5 Z",
        fill: PROP_PALETTE.AMBER,
    },
    // 3. Protruding control deck (jutting LEFT toward room center)
    {
        d: "M 38 78 L 74 94 L 58 108 L 20 90 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.5,
    },
    {
        d: "M 20 90 L 58 108 V 119 L 20 101 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.5,
    },
    // 4. Recessed CRT monitor bezel housing (facing LEFT into room)
    {
        d: "M 46 30 L 82 38 L 74 94 L 38 78 Z",
        fill: "#0b111e",
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.5,
    },
    // 5. Overhead marquee box + illuminated graphic insert (facing LEFT)
    {
        d: "M 40 8 L 84 12 L 82 38 L 45 31 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.6,
    },
    {
        d: "M 43 12 L 80 15.5 L 78.5 34 L 47 28 Z",
        fill: PROP_PALETTE.PINK,
    },
    {
        d: "M 50 18 L 70 20 V 23 L 50 21 Z M 52 24 L 66 25.5 V 28 L 52 26.5 Z",
        fill: "#090e18",
    },
    // 6. Viewer-facing side wall of cabinet (extending right to x=106 against the right room wall)
    {
        d: "M 84 12 H 106 V 186 H 72 V 120 L 58 119 V 108 L 74 94 L 82 38 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 1.8,
    },
    // Side-panel speaker vents & geometric stripe decal
    {
        d: "M 89 28 H 101 V 31 H 89 Z M 89 36 H 101 V 39 H 89 Z M 89 44 H 101 V 47 H 89 Z",
        fill: "#0b111e",
    },
    {
        d: "M 85 64 L 103 58 V 90 L 78 104 Z",
        fill: "rgba(56, 189, 248, 0.14)",
    },
    // 7. Joystick dust washer & arcade buttons on left-facing control deck
    {
        d: "M 32 88 A 5 2.5 0 1 0 42 88 A 5 2.5 0 1 0 32 88 Z",
        fill: "#090e18",
    },
    {
        d: "M 47 93 A 3.2 1.6 0 1 0 53.4 93 A 3.2 1.6 0 1 0 47 93 Z",
        fill: PROP_PALETTE.CYAN,
    },
    {
        d: "M 56 97 A 3.2 1.6 0 1 0 62.4 97 A 3.2 1.6 0 1 0 56 97 Z",
        fill: PROP_PALETTE.MINT,
    },
];

// Clipped CRT screen region on the left-facing front
const CRT_CLIP_PATH = "M 49 35 L 77 42 L 70 88 L 43 75 Z";

// Neon T-molding silhouette edge along the front-right corner of the cabinet
const TMOLDING_PATH = "M 83 13 L 81 38 L 73 94 L 58 108 V 119 L 72 120 V 185";

export class ArcadeProp implements HabitatProp {
    private particleTimer = 1.4;
    public readonly bounds = { w: 114, h: 190, anchorX: 0.5, anchorY: 1.0 };
    private tapFlash = 0;

    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) { }

    onTap(): void { this.tapFlash = 1; }

    enterInteraction(): void {
        this.particleTimer = 1.4;
    }

    updateInteraction(ctx: PropInteractionContext): ActivityChoreography {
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
        const targetW = 114;
        const targetH = 190;
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

        // 1. Grounding floor shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
        ctx.beginPath();
        ctx.ellipse(-2, -4, 56, 15, -0.22, 0, Math.PI * 2);
        ctx.fill();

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
        const scaleX = targetW / ARCADE_VIEWBOX.w;
        const scaleY = targetH / ARCADE_VIEWBOX.h;

        ctx.save();
        ctx.translate(-targetW * 0.5, -targetH);
        ctx.scale(scaleX, scaleY);

        // Animated CRT mini-game + scanlines (foreshortened on left-facing screen)
        ctx.save();
        ctx.clip(getCompiledPath(CRT_CLIP_PATH));
        ctx.fillStyle = this.tapFlash > 0.05 ? "#132c57" : "#081730";
        ctx.fillRect(42, 34, 36, 55);

        const shipX = 58 + Math.sin(timeSec * 3.4) * 7;
        const invX = 60 + Math.cos(timeSec * 2.1) * 7;
        const laserY = 74 - ((timeSec * 2.8) % 1) * 28;

        ctx.fillStyle = PROP_PALETTE.PINK;
        ctx.fillRect(invX - 3, 44, 5, 4);
        ctx.fillStyle = PROP_PALETTE.CYAN;
        ctx.fillRect(shipX - 3, 75, 5, 3);
        ctx.fillStyle = PROP_PALETTE.MINT;
        ctx.fillRect(shipX - 1, laserY, 2, 4);

        // Glass glare diagonal
        ctx.fillStyle = `rgba(255, 255, 255, ${0.08 + this.tapFlash * 0.14})`;
        ctx.fill(getCompiledPath("M 46 35 L 58 38 L 51 81 L 43 75 Z"));
        ctx.restore();

        // Glowing neon T-molding trim (brightens on focus or tapFlash)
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
        ctx.moveTo(37, 88);
        ctx.lineTo(35 + stickTilt, 77);
        ctx.stroke();

        ctx.fillStyle = PROP_PALETTE.PINK;
        ctx.beginPath();
        ctx.arc(35 + stickTilt, 76, 3.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}
