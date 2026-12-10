import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";
import {
    AtmosphereLightSource,
    PROP_PALETTE,
    type HabitatProp,
    type PropInteractionContext,
    type PropRenderContext,
} from "../pets/orb-bot/render/props/HabitatProp";
import { drawSvgLayers, getCompiledPath, type SvgPathLayer } from "../core/habitat/SvgPathRenderer";

// Wide panoramic observation bay viewBox (3 tall chamfered station ports)
const WINDOW_VIEWBOX = { w: 840, h: 280 } as const;

const WINDOW_FRAME_LAYERS: readonly SvgPathLayer[] = [
    // Outer structural bulkhead housing spanning all three bays
    {
        d: "M 18 6 H 822 L 836 20 V 260 L 822 274 H 18 L 4 260 V 20 Z",
        fill: PROP_PALETTE.BODY_DARK,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2.5,
    },
    // Left observation port bezel (chamfered space-station corners)
    {
        d: "M 28 18 H 262 L 274 30 V 250 L 262 262 H 28 L 16 250 V 30 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2,
    },
    // Center wide observation port bezel
    {
        d: "M 304 14 H 536 L 550 28 V 252 L 536 266 H 304 L 290 252 V 28 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2,
    },
    // Right observation port bezel
    {
        d: "M 578 18 H 812 L 824 30 V 250 L 812 262 H 578 L 566 250 V 30 Z",
        fill: PROP_PALETTE.BODY_MID,
        stroke: PROP_PALETTE.STROKE,
        strokeWidth: 2,
    },
    // Vertical bulkhead structural pillar accents between ports
    {
        d: "M 279 22 H 285 V 258 H 279 Z M 555 22 H 561 V 258 H 555 Z",
        fill: PROP_PALETTE.BODY_LIGHT,
    },
];

// Single combined clip path for all 3 tall viewports so one continuous exterior renders across all of them
const COMBINED_GLASS_CLIP =
    "M 34 26 H 256 L 266 36 V 244 L 256 254 H 34 L 24 244 V 36 Z " +
    "M 310 22 H 530 L 542 34 V 246 L 530 258 H 310 L 298 246 V 34 Z " +
    "M 584 26 H 806 L 816 36 V 244 L 806 254 H 584 L 574 244 V 36 Z";

export class WindowProp implements HabitatProp {
    public readonly bounds = { w: 880, h: 295, anchorX: 0.5, anchorY: 0.5 };
    private tapFlash = 0;

    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) { }

    onTap(): void { this.tapFlash = 1; }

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

    getLightSource(): AtmosphereLightSource {
        return {
            x: this.x,
            y: 1.0,
            z: 0.16,
            color: PROP_PALETTE.CYAN,
            radius: 190,
            intensity: 0.55 + this.tapFlash * 0.45,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);
        const targetW = 880;
        const targetH = 295;

        drawSvgLayers(
            ctx,
            WINDOW_FRAME_LAYERS,
            WINDOW_VIEWBOX.w,
            WINDOW_VIEWBOX.h,
            targetW,
            targetH,
            0.5,
            0.5,
        );

        const scaleX = targetW / WINDOW_VIEWBOX.w;
        const scaleY = targetH / WINDOW_VIEWBOX.h;

        ctx.save();
        ctx.translate(-targetW * 0.5, -targetH * 0.5);
        ctx.scale(scaleX, scaleY);

        // Clip to all 3 panoramic viewports at once
        ctx.save();
        ctx.clip(getCompiledPath(COMBINED_GLASS_CLIP));

        // 1. Deep Atmospheric Night Sky + Horizon Glow
        const sky = ctx.createLinearGradient(0, 18, 0, 260);
        sky.addColorStop(0, "#040812");
        sky.addColorStop(0.5, "#0b1933");
        sky.addColorStop(0.85, "#152b52");
        sky.addColorStop(1, "#1e3a6e");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 18, WINDOW_VIEWBOX.w, 244);

        // Subtle distant cyber-horizon band
        const horizonGlow = ctx.createLinearGradient(0, 195, 0, 260);
        horizonGlow.addColorStop(0, "rgba(56, 189, 248, 0)");
        horizonGlow.addColorStop(1, "rgba(56, 189, 248, 0.16)");
        ctx.fillStyle = horizonGlow;
        ctx.fillRect(0, 195, WINDOW_VIEWBOX.w, 65);

        // 2. Twinkling Starfield across the upper sky
        ctx.fillStyle = "#e2f2ff";
        for (let i = 0; i < 36; i++) {
            const sx = (i * 67 + 23) % WINDOW_VIEWBOX.w;
            const sy = 26 + ((i * 31) % 108);
            ctx.globalAlpha = 0.28 + 0.72 * Math.sin(timeSec * 2.1 + i * 1.4);
            const size = i % 4 === 0 ? 3 : 2;
            ctx.fillRect(sx, sy, size, size);
        }
        ctx.globalAlpha = 1;

        // 3. Far-Background Megastructure Silhouettes (slow parallax)
        const farParallax = renderCtx.cameraX * 38;
        const farTowers = [
            { x: -30, w: 86, h: 148 },
            { x: 90, w: 110, h: 176 },
            { x: 240, w: 94, h: 138 },
            { x: 370, w: 124, h: 188 },
            { x: 530, w: 98, h: 154 },
            { x: 660, w: 116, h: 168 },
            { x: 790, w: 84, h: 132 },
        ];
        ctx.fillStyle = "#081122";
        for (const ft of farTowers) {
            ctx.fillRect(ft.x + farParallax, 258 - ft.h, ft.w, ft.h);
        }

        // 4. Midground Detailed Skyline Towers (stronger parallax)
        const midParallax = renderCtx.cameraX * 20;
        const towers = [
            { x: -45, w: 62, h: 112, lit: true, beacon: false },
            { x: 28, w: 76, h: 158, lit: true, beacon: true },
            { x: 116, w: 54, h: 96, lit: false, beacon: false },
            { x: 182, w: 84, h: 144, lit: true, beacon: false },
            { x: 278, w: 66, h: 122, lit: true, beacon: false },
            { x: 356, w: 92, h: 172, lit: true, beacon: true },
            { x: 460, w: 58, h: 104, lit: false, beacon: false },
            { x: 530, w: 80, h: 148, lit: true, beacon: false },
            { x: 622, w: 72, h: 128, lit: true, beacon: true },
            { x: 706, w: 86, h: 152, lit: true, beacon: false },
            { x: 804, w: 64, h: 108, lit: false, beacon: false },
        ];

        for (let idx = 0; idx < towers.length; idx++) {
            const t = towers[idx];
            const tx = t.x + midParallax;
            const ty = 258 - t.h;

            ctx.fillStyle = "#060c18";
            ctx.fillRect(tx, ty, t.w, t.h);
            ctx.strokeStyle = "#172a4d";
            ctx.lineWidth = 1.2;
            ctx.strokeRect(tx, ty, t.w, t.h);

            // Blinking rooftop aircraft warning beacon
            if (t.beacon) {
                const blink = Math.sin(timeSec * 3.5 + idx) > 0.2 ? 0.9 : 0.15;
                ctx.fillStyle = `rgba(244, 114, 182, ${blink})`;
                ctx.fillRect(tx + t.w * 0.5 - 2, ty - 6, 4, 4);
            }

            // Lit cyber-loft window grids
            if (t.lit) {
                ctx.fillStyle = "rgba(56, 189, 248, 0.36)";
                for (let wy = ty + 14; wy < 242; wy += 18) {
                    ctx.fillRect(tx + 10, wy, 6, 4);
                    ctx.fillRect(tx + 24, wy, 6, 4);
                    if (t.w > 64) {
                        ctx.fillRect(tx + 42, wy + 7, 6, 4);
                    }
                }
            }
        }

        // 5. Passing Aerial Traffic / Hover-Skiffs across all 3 bays
        const skiff1X = ((timeSec * 46) % (WINDOW_VIEWBOX.w + 120)) - 60;
        ctx.fillStyle = PROP_PALETTE.PINK;
        ctx.fillRect(skiff1X, 92, 8, 3);
        ctx.fillStyle = "rgba(244, 114, 182, 0.25)";
        ctx.fillRect(skiff1X - 24, 92.5, 24, 2);

        const skiff2X = WINDOW_VIEWBOX.w + 60 - ((timeSec * 32 + 240) % (WINDOW_VIEWBOX.w + 120));
        ctx.fillStyle = PROP_PALETTE.CYAN;
        ctx.fillRect(skiff2X, 128, 7, 2.5);
        ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
        ctx.fillRect(skiff2X + 7, 128.5, 20, 1.5);

        // 6. Continuous Diagonal Rain Streaks across the entire observation bay
        ctx.strokeStyle = "rgba(148, 210, 255, 0.20)";
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 32; i++) {
            const rx = (i * 41 + timeSec * 32) % WINDOW_VIEWBOX.w;
            const ry = 22 + ((i * 29 + timeSec * 105) % 234);
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 8, ry + 18);
            ctx.stroke();
        }

        // 7. Diagonal Glass Reflection Sheen + Interactive Tap Pulse
        ctx.fillStyle = `rgba(255, 255, 255, ${0.035 + this.tapFlash * 0.08})`;
        ctx.fill(
            getCompiledPath(
                "M 56 26 H 118 L 76 254 H 30 Z " +
                "M 336 22 H 406 L 362 258 H 308 Z " +
                "M 608 26 H 670 L 628 254 H 582 Z",
            ),
        );

        ctx.restore();

        // Neon inner port rim trim (brightens on focus or tapFlash)
        const activeHighlight = isFocused || this.tapFlash > 0.05;
        ctx.strokeStyle = activeHighlight ? PROP_PALETTE.CYAN : "rgba(56, 189, 248, 0.38)";
        ctx.lineWidth = isFocused ? 2.4 : 1.6 + this.tapFlash * 1.4;
        ctx.stroke(getCompiledPath(COMBINED_GLASS_CLIP));

        ctx.restore();
    }
}
