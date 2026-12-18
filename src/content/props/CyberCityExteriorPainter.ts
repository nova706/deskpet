import { PROP_PALETTE, type PropRenderContext } from "../../contracts/HabitatProp";
import type { ExteriorScenePainter, TimeOfDayTheme } from "../../contracts/HabitatTheme";
import {
    drawIsoBox,
    drawIsoDiamond,
    drawIsoFaceInset,
    drawIsoVerticalQuad,
    translateIso,
} from "../../scene/IsoCanvasHelper";
import { isoLocal, isoToScreen, type ScreenPoint } from "../../scene/IsoProjection";

interface StreetBuildingSpec {
    readonly x: number;
    readonly y: number;
    readonly sx: number;
    readonly sy: number;
    readonly h: number;
    readonly tier: "MID" | "NEAR";
    readonly windowColor: string;
    readonly signColor?: string;
    readonly storefrontColor?: string;
}

const STREET_BUILDINGS: readonly StreetBuildingSpec[] = [
    // Corner tower across the intersection (tall enough to hide sky completely)
    { x: -11.5, y: -11.5, sx: 6.0, sy: 6.0, h: 30, tier: "MID", windowColor: PROP_PALETTE.CYAN, signColor: PROP_PALETTE.PINK },

    // Left-avenue across-street row (y = -11.5..-5.5, flanking the narrow 4-block street y = -5.5..-1.5)
    { x: -5.3, y: -11.5, sx: 5.2, sy: 6.0, h: 28, tier: "NEAR", windowColor: PROP_PALETTE.AMBER, storefrontColor: PROP_PALETTE.CYAN },
    { x: 0.1, y: -11.5, sx: 5.4, sy: 6.0, h: 29, tier: "MID", windowColor: PROP_PALETTE.MINT, signColor: PROP_PALETTE.CYAN, storefrontColor: PROP_PALETTE.PINK },
    { x: 5.7, y: -11.5, sx: 5.4, sy: 6.0, h: 27, tier: "NEAR", windowColor: PROP_PALETTE.CYAN, storefrontColor: PROP_PALETTE.AMBER },
    { x: 11.3, y: -11.5, sx: 5.6, sy: 6.0, h: 28, tier: "MID", windowColor: PROP_PALETTE.VIOLET, signColor: PROP_PALETTE.PINK },

    // Right-avenue across-street row (x = -11.5..-5.5, flanking the narrow 4-block street x = -5.5..-1.5)
    { x: -11.5, y: -5.3, sx: 6.0, sy: 5.2, h: 28, tier: "NEAR", windowColor: PROP_PALETTE.CYAN, storefrontColor: PROP_PALETTE.PINK },
    { x: -11.5, y: 0.1, sx: 6.0, sy: 5.4, h: 29, tier: "MID", windowColor: PROP_PALETTE.AMBER, signColor: PROP_PALETTE.MINT, storefrontColor: PROP_PALETTE.CYAN },
    { x: -11.5, y: 5.7, sx: 6.0, sy: 5.4, h: 27, tier: "NEAR", windowColor: PROP_PALETTE.PINK, storefrontColor: PROP_PALETTE.VIOLET },
    { x: -11.5, y: 11.3, sx: 6.0, sy: 5.6, h: 28, tier: "MID", windowColor: PROP_PALETTE.CYAN, signColor: PROP_PALETTE.AMBER },
];

export class CyberCityExteriorPainter implements ExteriorScenePainter<CanvasRenderingContext2D> {
    resolveTheme(hour: number): TimeOfDayTheme {
        const h = ((hour % 24) + 24) % 24;

        if (h >= 5.5 && h < 8.5) {
            const t = Math.sin(((h - 5.5) / 3.0) * Math.PI);
            return {
                skyTop: "#131b3a",
                skyMid: "#4c2a5e",
                skyHorizon: "#fb923c",
                horizonGlow: `rgba(251, 146, 60, ${0.35 + t * 0.25})`,
                starAlpha: Math.max(0, 1 - (h - 5.5) / 2.0),
                cityLightAlpha: Math.max(0.45, 1 - (h - 5.5) / 2.5),
                beamPrimary: "#fdba74",
                beamSecondary: "#f472b6",
                beamAlpha: 0.16 + t * 0.06,
                floorPoolColor: "#fb923c",
                floorPoolIntensity: 0.55,
                farSilhouette: "#1a2240",
                midLeftFace: "#171d38",
                midRightFace: "#242c52",
                nearLeftFace: "#10152b",
                nearRightFace: "#1c2342",
            };
        }

        if (h >= 8.5 && h < 17.0) {
            return {
                skyTop: "#0369a1",
                skyMid: "#38bdf8",
                skyHorizon: "#bae6fd",
                horizonGlow: "rgba(224, 242, 254, 0.35)",
                starAlpha: 0,
                cityLightAlpha: 0.32,
                beamPrimary: "#e0f2fe",
                beamSecondary: "#bae6fd",
                beamAlpha: 0.18,
                floorPoolColor: "#7dd3fc",
                floorPoolIntensity: 0.62,
                farSilhouette: "#2b527a",
                midLeftFace: "#1e3a5f",
                midRightFace: "#2d5588",
                nearLeftFace: "#162b47",
                nearRightFace: "#23436e",
            };
        }

        if (h >= 17.0 && h < 20.5) {
            const t = Math.sin(((h - 17.0) / 3.5) * Math.PI);
            return {
                skyTop: "#141436",
                skyMid: "#6b215c",
                skyHorizon: "#f97316",
                horizonGlow: `rgba(244, 114, 182, ${0.32 + t * 0.28})`,
                starAlpha: Math.max(0, (h - 18.0) / 2.5),
                cityLightAlpha: Math.min(1, 0.5 + (h - 17.0) / 2.5),
                beamPrimary: "#fb7185",
                beamSecondary: "#fbbf24",
                beamAlpha: 0.17 + t * 0.06,
                floorPoolColor: "#f472b6",
                floorPoolIntensity: 0.58,
                farSilhouette: "#201a3b",
                midLeftFace: "#181433",
                midRightFace: "#27204d",
                nearLeftFace: "#100d24",
                nearRightFace: "#1d183b",
            };
        }

        return {
            skyTop: "#050814",
            skyMid: "#0d1733",
            skyHorizon: "#133b52",
            horizonGlow: "rgba(56, 189, 248, 0.20)",
            starAlpha: 1,
            cityLightAlpha: 1,
            beamPrimary: PROP_PALETTE.CYAN,
            beamSecondary: PROP_PALETTE.PINK,
            beamAlpha: 0.14,
            floorPoolColor: PROP_PALETTE.CYAN,
            floorPoolIntensity: 0.48,
            farSilhouette: "#0b1429",
            midLeftFace: "#0b1326",
            midRightFace: "#13203d",
            nearLeftFace: "#080e1d",
            nearRightFace: "#101b36",
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        renderCtx: PropRenderContext,
        theme: TimeOfDayTheme,
    ): void {
        const { width, height, cameraX, cameraY, zoom } = renderCtx;

        // Deep urban canyon base fill (buildings cover the entire frame)
        ctx.fillStyle = theme.nearLeftFace;
        ctx.fillRect(0, 0, width, height);

        // Lock exterior to habitat isometric grid at street level (z = -5.5 below 2nd-story loft)
        const origin = isoToScreen({ x: 0, y: 0, z: -5.5 }, width, height, cameraX, cameraY, zoom);
        ctx.save();
        ctx.translate(origin.x, origin.y);
        ctx.scale(zoom, zoom);

        // 1. Narrow 4-block street canyon, sidewalks, crosswalks & streetlamps
        this.drawStreetCanyon(ctx, timeSec, theme);

        // 2. Back-to-front tall across-street facades filling the viewport
        const sorted = [...STREET_BUILDINGS].sort((a, b) => (a.x + a.y) - (b.x + b.y));
        for (const b of sorted) {
            this.drawBuildingFacade(ctx, b, timeSec, theme);
        }

        // 3. Street-level hover-car traffic & low-altitude delivery drones
        this.drawTrafficAndDrones(ctx, timeSec);

        ctx.restore();
    }

    private drawStreetCanyon(ctx: CanvasRenderingContext2D, timeSec: number, theme: TimeOfDayTheme): void {
    // Sidewalk base slab
        ctx.save();
        translateIso(ctx, 2, 2, 0);
        drawIsoDiamond(ctx, 36, 36, theme.midLeftFace);
        ctx.restore();

        // Narrow 4-block asphalt lanes (y = -5.2..-1.4 and x = -5.2..-1.4)
        ctx.save();
        translateIso(ctx, 4, -3.3, 0.02);
        drawIsoDiamond(ctx, 32, 3.8, "#070b14");
        ctx.restore();

        ctx.save();
        translateIso(ctx, -3.3, 4, 0.02);
        drawIsoDiamond(ctx, 3.8, 32, "#070b14");
        ctx.restore();

        // Center intersection asphalt square
        ctx.save();
        translateIso(ctx, -3.3, -3.3, 0.02);
        drawIsoDiamond(ctx, 3.8, 3.8, "#070b14");
        ctx.restore();

        // Glowing cyan & magenta sidewalk curbs
        this.strokeWorldLine(ctx, isoLocal(-1.4, -1.4, 0.04), isoLocal(18, -1.4, 0.04), PROP_PALETTE.CYAN, 1.8, 0.65);
        this.strokeWorldLine(ctx, isoLocal(-1.4, -1.4, 0.04), isoLocal(-1.4, 18, 0.04), PROP_PALETTE.CYAN, 1.8, 0.65);
        this.strokeWorldLine(ctx, isoLocal(-5.2, -5.2, 0.04), isoLocal(18, -5.2, 0.04), PROP_PALETTE.PINK, 1.8, 0.65);
        this.strokeWorldLine(ctx, isoLocal(-5.2, -5.2, 0.04), isoLocal(-5.2, 18, 0.04), PROP_PALETTE.PINK, 1.8, 0.65);

        // Dashed center lane dividers
        ctx.save();
        ctx.setLineDash([8, 8]);
        this.strokeWorldLine(ctx, isoLocal(-1.0, -3.3, 0.03), isoLocal(18, -3.3, 0.03), "rgba(148, 163, 184, 0.35)", 1.2, 0.8);
        this.strokeWorldLine(ctx, isoLocal(-3.3, -1.0, 0.03), isoLocal(-3.3, 18, 0.03), "rgba(148, 163, 184, 0.35)", 1.2, 0.8);
        ctx.restore();

        // Zebra crosswalks framing the intersection
        for (let i = 0; i < 4; i++) {
            const u = -4.7 + i * 0.95;
            this.strokeWorldLine(ctx, isoLocal(-1.1, u, 0.03), isoLocal(-0.4, u, 0.03), "rgba(226, 232, 240, 0.45)", 2.2, 0.75);
            this.strokeWorldLine(ctx, isoLocal(u, -1.1, 0.03), isoLocal(u, -0.4, 0.03), "rgba(226, 232, 240, 0.45)", 2.2, 0.75);
        }

        // Cyberpunk streetlamps with subtle ground glow pools
        const lamps = [
            { x: 1.5, y: -1.1 },
            { x: 7.5, y: -1.1 },
            { x: -1.1, y: 1.5 },
            { x: -1.1, y: 7.5 },
            { x: 2.5, y: -5.4 },
            { x: -5.4, y: 2.5 },
        ];
        const pulse = 0.85 + 0.15 * Math.sin(timeSec * 2.5);
        for (const lamp of lamps) {
            const base = isoLocal(lamp.x, lamp.y, 0.04);
            const top = isoLocal(lamp.x, lamp.y, 2.3);
            ctx.fillStyle = `rgba(56, 189, 248, ${0.14 * pulse})`;
            ctx.beginPath();
            ctx.ellipse(base.x, base.y, 18, 9, 0, 0, Math.PI * 2);
            ctx.fill();

            this.strokeWorldLine(ctx, base, top, "#475569", 1.8, 0.9);
            ctx.fillStyle = PROP_PALETTE.CYAN;
            ctx.beginPath();
            ctx.arc(top.x, top.y, 2.2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    private drawBuildingFacade(
        ctx: CanvasRenderingContext2D,
        b: StreetBuildingSpec,
        timeSec: number,
        theme: TimeOfDayTheme,
    ): void {
        const leftCol = b.tier === "MID" ? theme.midLeftFace : theme.nearLeftFace;
        const rightCol = b.tier === "MID" ? theme.midRightFace : theme.nearRightFace;
        ctx.save();
        translateIso(ctx, b.x + b.sx * 0.5, b.y + b.sy * 0.5, 0);
        drawIsoBox(ctx, b.sx, b.sy, b.h, {
            top: rightCol,
            left: leftCol,
            right: rightCol,
            stroke: "#1e293b",
            strokeWidth: 1.4,
        });
        const hx = b.sx * 0.5;
        const hy = b.sy * 0.5;
        // Ground-floor recessed storefront bay
        if (b.storefrontColor) {
            drawIsoFaceInset(ctx, "LEFT", hy + 0.02, -hx + 0.45, hx - 0.45, 0.25, 2.5, {
                fill: "#070c18",
                stroke: b.storefrontColor,
                ventCount: 2,
                ventColor: b.storefrontColor,
            });
            drawIsoFaceInset(ctx, "RIGHT", hx + 0.02, -hy + 0.45, hy - 0.45, 0.25, 2.5, {
                fill: "#070c18",
                stroke: b.storefrontColor,
                ventCount: 2,
                ventColor: b.storefrontColor,
            });
        }
        // Dense architectural window grid rising all the way up the facade
        ctx.save();
        ctx.globalAlpha = 0.32 + 0.68 * theme.cityLightAlpha;
        ctx.strokeStyle = b.windowColor;
        ctx.lineWidth = 1.6;
        for (let wz = 3.4; wz < b.h - 0.8; wz += 1.15) {
            const l0 = isoLocal(-hx + 0.45, hy + 0.02, wz);
            const l1 = isoLocal(hx - 0.45, hy + 0.02, wz);
            const r0 = isoLocal(hx + 0.02, -hy + 0.45, wz);
            const r1 = isoLocal(hx + 0.02, hy - 0.45, wz);
            ctx.beginPath();
    ctx.moveTo(l0.x, l0.y);
    ctx.lineTo(l1.x, l1.y);
    ctx.moveTo(r0.x, r0.y);
    ctx.lineTo(r1.x, r1.y);
    ctx.stroke();
}
        ctx.restore();
        // Vertical glowing holographic neon billboard on the facade
        if (b.signColor) {
            const glow = 0.34 + 0.16 * Math.sin(timeSec * 3.0 + b.x);
            drawIsoVerticalQuad(ctx, -hx + 0.5, hy + 0.05, -hx + 1.65, hy + 0.05, 4.2, 12.2, {
                fill: `rgba(15, 23, 42, 0.85)`,
                stroke: b.signColor,
                lineWidth: 1.5,
            }, (uv) => {
                ctx.fillStyle = b.signColor!;
                ctx.globalAlpha = glow + 0.35;
                for (let row = 0; row < 5; row++) {
                    const p0 = uv(0.2, 0.14 + row * 0.16);
                    const p1 = uv(0.8, 0.14 + row * 0.16);
                    const p2 = uv(0.8, 0.22 + row * 0.16);
                    const p3 = uv(0.2, 0.22 + row * 0.16);
                    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p3.x, p3.y);
    ctx.closePath();
    ctx.fill();
    }
});
}
        ctx.restore();
    }
    private drawTrafficAndDrones(ctx: CanvasRenderingContext2D, timeSec: number): void {
        const span = 28;
        for (let i = 0; i < 4; i++) {
            const tA = ((timeSec * 3.2 + i * 7.0) % span) - 10;
            const pA0 = isoLocal(tA, -2.5, 0.28);
            const pA1 = isoLocal(tA + 1.3, -2.5, 0.28);
            this.strokeWorldLine(ctx, pA0, pA1, PROP_PALETTE.CYAN, 3.4, 0.92);
            const tB = 18 - ((timeSec * 2.7 + i * 7.0) % span);
            const pB0 = isoLocal(-4.1, tB, 0.28);
            const pB1 = isoLocal(-4.1, tB - 1.3, 0.28);
            this.strokeWorldLine(ctx, pB0, pB1, PROP_PALETTE.PINK, 3.4, 0.92);
}
    // Low-altitude cruising courier drone between the facades
    const droneX = -8 + ((timeSec * 2.0) % 24);
    const bobZ = 6.2 + Math.sin(timeSec * 2.8) * 0.22;
    const dronePos = isoLocal(droneX, -3.2, bobZ);
    const droneTail = isoLocal(droneX - 1.4, -3.2, bobZ);
    this.strokeWorldLine(ctx, droneTail, dronePos, PROP_PALETTE.MINT, 2.2, 0.75);
    ctx.fillStyle = PROP_PALETTE.MINT;
    ctx.beginPath();
    ctx.arc(dronePos.x, dronePos.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
}
    private strokeWorldLine(
        ctx: CanvasRenderingContext2D,
    a: ScreenPoint,
    b: ScreenPoint,
    color: string,
    width: number,
    alpha: number,
): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
}
}
