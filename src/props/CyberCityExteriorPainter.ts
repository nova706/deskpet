import { PROP_PALETTE, type PropRenderContext } from "../core/contracts/HabitatProp";
import { applyWallShear } from "../core/habitat/IsoCanvasHelper";

export interface TimeOfDayTheme {
    readonly skyTop: string;
    readonly skyMid: string;
    readonly skyHorizon: string;
    readonly horizonGlow: string;
    readonly starAlpha: number;
    readonly cityLightAlpha: number;
    readonly beamPrimary: string;
    readonly beamSecondary: string;
    readonly beamAlpha: number;
    readonly floorPoolColor: string;
    readonly floorPoolIntensity: number;
    readonly farSilhouette: string;
    readonly midLeftFace: string;
    readonly midRightFace: string;
    readonly nearLeftFace: string;
    readonly nearRightFace: string;
}

export interface ExteriorScenePainter {
    resolveTheme(hour: number): TimeOfDayTheme;
    draw(
        ctx: CanvasRenderingContext2D,
        viewW: number,
        viewH: number,
        timeSec: number,
        renderCtx: PropRenderContext,
        theme: TimeOfDayTheme,
    ): void;
}

export class CyberCityExteriorPainter implements ExteriorScenePainter {
    resolveTheme(hour: number): TimeOfDayTheme {
        const h = ((hour % 24) + 24) % 24;

        // Sunrise (05:30 -> 08:30)
        if (h >= 5.5 && h < 8.5) {
            const t = Math.sin(((h - 5.5) / 3.0) * Math.PI);
            return {
                skyTop: "#131b3a",
                skyMid: "#4c2a5e",
                skyHorizon: "#fb923c",
                horizonGlow: `rgba(251, 146, 60, ${0.35 + t * 0.25})`,
                starAlpha: Math.max(0, 1 - (h - 5.5) / 2.0),
                cityLightAlpha: Math.max(0.22, 1 - (h - 5.5) / 2.5),
                beamPrimary: "#fdba74",
                beamSecondary: "#f472b6",
                beamAlpha: 0.16 + t * 0.06,
                floorPoolColor: "#fb923c",
                floorPoolIntensity: 0.55,
                farSilhouette: "#1d1e3b",
                midLeftFace: "#141830",
                midRightFace: "#22274a",
                nearLeftFace: "#0c0f21",
                nearRightFace: "#171c38",
            };
        }

        // Daytime (08:30 -> 17:00)
        if (h >= 8.5 && h < 17.0) {
            return {
                skyTop: "#0369a1",
                skyMid: "#38bdf8",
                skyHorizon: "#bae6fd",
                horizonGlow: "rgba(224, 242, 254, 0.35)",
                starAlpha: 0,
                cityLightAlpha: 0.15,
                beamPrimary: "#e0f2fe",
                beamSecondary: "#bae6fd",
                beamAlpha: 0.18,
                floorPoolColor: "#7dd3fc",
                floorPoolIntensity: 0.62,
                farSilhouette: "#3b6998",
                midLeftFace: "#1f4068",
                midRightFace: "#326299",
                nearLeftFace: "#142b47",
                nearRightFace: "#224670",
            };
        }

        // Sunset (17:00 -> 20:30)
        if (h >= 17.0 && h < 20.5) {
            const t = Math.sin(((h - 17.0) / 3.5) * Math.PI);
            return {
                skyTop: "#141436",
                skyMid: "#6b215c",
                skyHorizon: "#f97316",
                horizonGlow: `rgba(244, 114, 182, ${0.32 + t * 0.28})`,
                starAlpha: Math.max(0, (h - 18.0) / 2.5),
                cityLightAlpha: Math.min(1, 0.3 + (h - 17.0) / 2.5),
                beamPrimary: "#fb7185",
                beamSecondary: "#fbbf24",
                beamAlpha: 0.17 + t * 0.06,
                floorPoolColor: "#f472b6",
                floorPoolIntensity: 0.58,
                farSilhouette: "#241d42",
                midLeftFace: "#16132e",
                midRightFace: "#261f4a",
                nearLeftFace: "#0d0b1f",
                nearRightFace: "#1a1536",
            };
        }

        // Cyber Night (20:30 -> 05:30)
        return {
            skyTop: "#050814",
            skyMid: "#111c3d",
            skyHorizon: "#164e63",
            horizonGlow: "rgba(244, 114, 182, 0.22)",
            starAlpha: 1,
            cityLightAlpha: 1,
            beamPrimary: PROP_PALETTE.CYAN,
            beamSecondary: PROP_PALETTE.PINK,
            beamAlpha: 0.14,
            floorPoolColor: PROP_PALETTE.CYAN,
            floorPoolIntensity: 0.48,
            farSilhouette: "#0e1830",
            midLeftFace: "#080f21",
            midRightFace: "#111e3d",
            nearLeftFace: "#050914",
            nearRightFace: "#0b1429",
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        viewW: number,
        viewH: number,
        timeSec: number,
        renderCtx: PropRenderContext,
        theme: TimeOfDayTheme,
    ): void {
        this.drawSkyAndHorizon(ctx, viewW, viewH, theme);
        this.drawStars(ctx, viewW, timeSec, theme.starAlpha);

        // Counter-shear locally so vertical building edges stand upright in screen space
        ctx.save();
        applyWallShear(ctx, "RIGHT", 0, 140);

        const parallax = renderCtx.cameraX * 0.12;
        this.drawDistantSkyline(ctx, viewH, parallax * 0.4, theme);
        this.drawMidgroundIsoSkyline(ctx, viewH, timeSec, parallax * 0.75, theme);
        this.drawForegroundIsoStructures(ctx, viewW, viewH, timeSec, parallax, theme);
        this.drawIsoAerialTraffic(ctx, viewW, timeSec);

        ctx.restore();
    }

    private drawSkyAndHorizon(
        ctx: CanvasRenderingContext2D,
        viewW: number,
        viewH: number,
        theme: TimeOfDayTheme,
    ): void {
        const sky = ctx.createLinearGradient(0, 18, 0, viewH);
        sky.addColorStop(0, theme.skyTop);
        sky.addColorStop(0.52, theme.skyMid);
        sky.addColorStop(1, theme.skyHorizon);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 18, viewW, viewH);

        const glow = ctx.createRadialGradient(viewW * 0.5, viewH * 0.82, 20, viewW * 0.5, viewH * 0.82, viewW * 0.55);
        glow.addColorStop(0, theme.horizonGlow);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(0, 18, viewW, viewH);
    }

    private drawStars(
        ctx: CanvasRenderingContext2D,
        viewW: number,
        timeSec: number,
        starAlpha: number,
    ): void {
        if (starAlpha <= 0.02) return;
        ctx.save();
        ctx.fillStyle = "#e2f2ff";
        for (let i = 0; i < 36; i++) {
            const sx = (i * 67 + 23) % viewW;
            const sy = 26 + ((i * 31) % 115);
            const twinkle = 0.3 + 0.7 * Math.sin(timeSec * 2.1 + i * 1.4);
            ctx.globalAlpha = starAlpha * twinkle;
            ctx.fillRect(sx, sy, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
        }
        ctx.restore();
    }

    /** Far background layer: soft isometric silhouettes rising high into the haze */
    private drawDistantSkyline(
        ctx: CanvasRenderingContext2D,
        viewH: number,
        offsetX: number,
        theme: TimeOfDayTheme,
    ): void {
        const baseY = viewH + 140;
        const towers = [
            { cx: 55, span: 46, h: 310 },
            { cx: 145, span: 40, h: 390 },
            { cx: 250, span: 52, h: 295 },
            { cx: 370, span: 44, h: 420 },
            { cx: 495, span: 54, h: 340 },
            { cx: 615, span: 42, h: 405 },
            { cx: 725, span: 48, h: 320 },
            { cx: 820, span: 46, h: 375 },
        ];
        for (const t of towers) {
            this.drawIsoTowerCorner(
                ctx,
                t.cx + offsetX,
                baseY - t.h,
                baseY + 140,
                t.span,
                t.span,
                theme.farSilhouette,
                theme.farSilhouette,
                theme.farSilhouette,
                false,
            );
        }
    }

    /** Midground layer: tall neighboring towers + stepped mid-rise roofs with 2:1 isometric caps */
    private drawMidgroundIsoSkyline(
        ctx: CanvasRenderingContext2D,
        viewH: number,
        timeSec: number,
        offsetX: number,
        theme: TimeOfDayTheme,
    ): void {
        const baseY = viewH + 140;
        // Several towers exceed 460px so they extend naturally past the top window frame
        const structures = [
            { cx: 85, lSpan: 48, rSpan: 52, h: 480, spire: 0, win: "rgba(56, 189, 248, 0.42)" },
            { cx: 215, lSpan: 54, rSpan: 48, h: 335, spire: 52, win: "rgba(251, 191, 36, 0.35)" },
            { cx: 350, lSpan: 44, rSpan: 48, h: 510, spire: 0, win: "rgba(52, 211, 153, 0.38)" },
            { cx: 475, lSpan: 58, rSpan: 54, h: 365, spire: 64, win: "rgba(56, 189, 248, 0.46)" },
            { cx: 610, lSpan: 48, rSpan: 44, h: 490, spire: 0, win: "rgba(244, 114, 182, 0.35)" },
            { cx: 740, lSpan: 52, rSpan: 56, h: 350, spire: 48, win: "rgba(56, 189, 248, 0.40)" },
        ];

        structures.forEach((s, idx) => {
            const cx = s.cx + offsetX;
            const topY = baseY - s.h;

            this.drawIsoTowerCorner(
                ctx,
                cx,
                topY,
                baseY + 140,
                s.lSpan,
                s.rSpan,
                theme.midLeftFace,
                theme.midRightFace,
                theme.farSilhouette,
                true,
            );

            if (s.spire > 0) {
                const roofPeakY = topY - (s.lSpan + s.rSpan) * 0.25;
                ctx.strokeStyle = theme.midRightFace;
                ctx.lineWidth = 2.4;
                ctx.beginPath();
                ctx.moveTo(cx, roofPeakY);
                ctx.lineTo(cx, roofPeakY - s.spire);
                ctx.stroke();

                if (theme.cityLightAlpha > 0.25) {
                    const blink = Math.sin(timeSec * 3.2 + idx * 1.7) > 0.1 ? 0.95 : 0.2;
                    ctx.fillStyle = `rgba(244, 114, 182, ${blink * theme.cityLightAlpha})`;
                    ctx.fillRect(cx - 2, roofPeakY - s.spire - 4, 4, 4);
                }
            }

            // Isometric sheared window strips along both left (-0.5) and right (+0.5) facades
            ctx.save();
            ctx.globalAlpha = 0.22 + 0.78 * theme.cityLightAlpha;
            ctx.strokeStyle = s.win;
            ctx.lineWidth = 3.2;

            for (let wy = Math.max(40, topY + 18); wy < baseY - 10; wy += 16) {
                const rowIdx = Math.floor(wy / 16);
                if ((idx + rowIdx) % 3 !== 0) {
                    ctx.beginPath();
                    ctx.moveTo(cx - s.lSpan * 0.78, wy - s.lSpan * 0.39);
                    ctx.lineTo(cx - s.lSpan * 0.22, wy - s.lSpan * 0.11);
                    ctx.stroke();
                }
                if ((idx + rowIdx + 1) % 3 !== 0) {
                    ctx.beginPath();
                    ctx.moveTo(cx + s.rSpan * 0.22, wy - s.rSpan * 0.11);
                    ctx.lineTo(cx + s.rSpan * 0.78, wy - s.rSpan * 0.39);
                    ctx.stroke();
                }
            }
            ctx.restore();
        });
    }

    /** Foreground layer: isometric sky-bridge parallel to loft wall + tall foreground corner towers */
    private drawForegroundIsoStructures(
        ctx: CanvasRenderingContext2D,
        viewW: number,
        viewH: number,
        timeSec: number,
        offsetX: number,
        theme: TimeOfDayTheme,
    ): void {
        const baseY = viewH + 140;

        // 1. Isometric Elevated Transit Viaduct running parallel to the loft wall (slope +0.5)
        const bridgeLeftY = baseY - 195;
        const spanW = viewW + 180;
        const slopeRise = spanW * 0.5;
        const xStart = -60 + offsetX;

        ctx.fillStyle = theme.nearLeftFace;
        ctx.beginPath();
        ctx.moveTo(xStart, bridgeLeftY);
        ctx.lineTo(xStart + spanW, bridgeLeftY + slopeRise);
        ctx.lineTo(xStart + spanW, bridgeLeftY + slopeRise + 13);
        ctx.lineTo(xStart, bridgeLeftY + 13);
        ctx.closePath();
        ctx.fill();

        const pylonXs = new Array(130, 370, 610, 810);
        for (const px of pylonXs) {
            const py = bridgeLeftY + (px - -60) * 0.5;
            ctx.fillRect(px + offsetX, py, 16, 260);
        }

        if (theme.cityLightAlpha > 0.2) {
            ctx.save();
            ctx.globalAlpha = 0.58 * theme.cityLightAlpha;
            ctx.strokeStyle = PROP_PALETTE.CYAN;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(xStart, bridgeLeftY + 4);
            ctx.lineTo(xStart + spanW, bridgeLeftY + slopeRise + 4);
            ctx.stroke();
            ctx.restore();
        }

        // 2. Left-Pane Foreground Isometric Corner Tower (rises above top of window frame)
        this.drawIsoTowerCorner(
            ctx,
            36 + offsetX,
            -40,
            baseY + 140,
            36,
            40,
            theme.nearLeftFace,
            theme.nearRightFace,
            theme.midRightFace,
            true,
        );
        if (theme.cityLightAlpha > 0.2) {
            const pulse = (0.75 + 0.25 * Math.sin(timeSec * 3.8)) * theme.cityLightAlpha;
            ctx.save();
            ctx.globalAlpha = pulse;
            ctx.fillStyle = PROP_PALETTE.PINK;
            ctx.beginPath();
            ctx.moveTo(46 + offsetX, 155);
            ctx.lineTo(54 + offsetX, 151);
            ctx.lineTo(54 + offsetX, 207);
            ctx.lineTo(46 + offsetX, 211);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        // 3. Center-Right Megastructure Isometric Corner Tower + Sheared Cyan Holoboard
        this.drawIsoTowerCorner(
            ctx,
            530 + offsetX,
            -30,
            baseY + 140,
            44,
            48,
            theme.nearLeftFace,
            theme.nearRightFace,
            theme.midRightFace,
            true,
        );
        if (theme.cityLightAlpha > 0.2) {
            const pulse = (0.78 + 0.22 * Math.cos(timeSec * 2.9)) * theme.cityLightAlpha;
            ctx.save();
            ctx.globalAlpha = pulse;
            ctx.fillStyle = PROP_PALETTE.CYAN;
            ctx.beginPath();
            ctx.moveTo(538 + offsetX, 134);
            ctx.lineTo(568 + offsetX, 119);
            ctx.lineTo(568 + offsetX, 138);
            ctx.lineTo(538 + offsetX, 153);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }

    /**
     * Draws a solid 2:1 isometric building corner with a closed isometric roof cap.
     */
    private drawIsoTowerCorner(
        ctx: CanvasRenderingContext2D,
        cx: number,
        topCornerY: number,
        bottomY: number,
        leftSpan: number,
        rightSpan: number,
        leftColor: string,
        rightColor: string,
        roofColor: string,
        drawRim: boolean,
    ): void {
        const leftTopY = topCornerY - leftSpan * 0.5;
        const rightTopY = topCornerY - rightSpan * 0.5;
        const backPeakX = cx + (rightSpan - leftSpan);
        const backPeakY = topCornerY - (leftSpan + rightSpan) * 0.5;

        // Closed 2:1 Isometric Roof Cap
        ctx.fillStyle = roofColor;
        ctx.beginPath();
        ctx.moveTo(cx, topCornerY);
        ctx.lineTo(cx - leftSpan, leftTopY);
        ctx.lineTo(backPeakX, backPeakY);
        ctx.lineTo(cx + rightSpan, rightTopY);
        ctx.closePath();
        ctx.fill();

        // Left shaded facade
        ctx.fillStyle = leftColor;
        ctx.beginPath();
        ctx.moveTo(cx - leftSpan, leftTopY);
        ctx.lineTo(cx, topCornerY);
        ctx.lineTo(cx, bottomY);
        ctx.lineTo(cx - leftSpan, bottomY);
        ctx.closePath();
        ctx.fill();

        // Right lit facade
        ctx.fillStyle = rightColor;
        ctx.beginPath();
        ctx.moveTo(cx, topCornerY);
        ctx.lineTo(cx + rightSpan, rightTopY);
        ctx.lineTo(cx + rightSpan, bottomY);
        ctx.lineTo(cx, bottomY);
        ctx.closePath();
        ctx.fill();

        if (drawRim) {
            ctx.strokeStyle = "rgba(148, 197, 255, 0.18)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(cx - leftSpan, leftTopY);
            ctx.lineTo(cx, topCornerY);
            ctx.lineTo(cx + rightSpan, rightTopY);
            ctx.moveTo(cx, topCornerY);
            ctx.lineTo(cx, bottomY);
            ctx.stroke();
        }
    }
    
    /** Aerial traffic & monorail moving along the 2:1 isometric street grid (+0.5 slope) */
    private drawIsoAerialTraffic(
        ctx: CanvasRenderingContext2D,
        viewW: number,
        timeSec: number,
    ): void {
    
        // High-altitude speeder moving along +0.5 isometric axis
        const t1 = ((timeSec * 68) % (viewW + 240)) - 120;
        const y1 = 105 + t1 * 0.5;
        const g1 = ctx.createLinearGradient(t1 - 48, y1 - 24, t1 + 8, y1 + 4);
    
        g1.addColorStop(0, "rgba(244, 114, 182, 0)");
        g1.addColorStop(1, "rgba(244, 114, 182, 0.85)");
    
        ctx.strokeStyle = g1;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(t1 - 48, y1 - 24);
        ctx.lineTo(t1 + 8, y1 + 4);
        ctx.stroke();
    
        // Isometric monorail gliding along the sloped sky-bridge
        const t2 = viewW + 140 - ((timeSec * 52) % (viewW + 280));
        const y2 = 313 + (t2 + 60) * 0.5;
    
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.moveTo(t2, y2);
        ctx.lineTo(t2 + 64, y2 + 32);
        ctx.lineTo(t2 + 64, y2 + 39);
        ctx.lineTo(t2, y2 + 7);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = PROP_PALETTE.CYAN;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(t2 + 4, y2 + 4);
        ctx.lineTo(t2 + 60, y2 + 32);
        ctx.stroke();
    }
}
