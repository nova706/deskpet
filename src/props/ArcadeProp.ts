import {
    BaseHabitatProp,
    PROP_PALETTE,
    type AtmosphereLightSource,
    type IsoPlacement,
    type PropInteractionView,
    type PropRenderContext,
} from "../core/contracts/HabitatProp";
import { drawIsoBox, drawIsoDiamond, drawIsoVerticalQuad, translateIso } from "../core/habitat/IsoCanvasHelper";
import { isoLocal } from "../core/habitat/IsoProjection";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class ArcadeProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 1.05, spanY: 1.0, heightZ: 2.35 };
    private particleTimer = 1.4;
    private tapFlash = 0;

    constructor(placement: IsoPlacement) {
        super({
            inspectOffset: { dgx: 1.35, dgy: 0.05, dgz: 0.65 },
            useOffset: { dgx: 1.05, dgy: 0.05, dgz: 0.68 },
            ...placement,
        });
    }

    onTap(): void {
        this.tapFlash = 1;
    }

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
            gx: this.gx + 0.55,
            gy: this.gy,
            gz: this.gz,
            color: isFocused ? PROP_PALETTE.PINK : PROP_PALETTE.CYAN,
            radius: 85,
            intensity: isFocused ? 0.95 : 0.45 + this.tapFlash * 0.5,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);
        const highlight = isFocused || this.tapFlash > 0.15;
        const neon = highlight ? PROP_PALETTE.PINK : PROP_PALETTE.CYAN;

        // 1. Isometric floor shadow matching cabinet footprint
        ctx.save();
        ctx.translate(4, 4);
        drawIsoDiamond(ctx, 1.15, 1.08, "rgba(0, 0, 0, 0.48)");
        ctx.restore();

        // 2. Lower Cabinet Body (z: 0 -> 1.05, facing +gx down-right)
        drawIsoBox(ctx, 0.92, 0.92, 1.05, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#111a2e",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // Coin door recess & glowing slots on the +gx front-right face
        this.drawFrontRightPanel(ctx, 0.46, 0.22, 0.52, 0.72, "#090e18", "#263754");
        this.drawFrontRightPanel(ctx, 0.46, 0.42, 0.08, 0.12, PROP_PALETTE.AMBER);
        this.drawFrontRightPanel(ctx, 0.46, 0.60, 0.08, 0.12, PROP_PALETTE.AMBER);

        // 3. Protruding Control Deck (z: 1.02 -> 1.18, jutting forward along +gx)
        ctx.save();
        translateIso(ctx, 0.14, 0.14, 1.02);
        drawIsoBox(ctx, 1.16, 0.96, 0.16, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        const btn1 = isoLocal(0.44, -0.22, 0.16);
        const btn2 = isoLocal(0.50, -0.05, 0.16);

        ctx.fillStyle = PROP_PALETTE.CYAN;
        ctx.beginPath();
        ctx.ellipse(btn1.x, btn1.y, 4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = PROP_PALETTE.MINT;
        ctx.beginPath();
        ctx.ellipse(btn2.x, btn2.y, 4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 4. Upper Monitor Housing (z: 1.18 -> 1.98)
        ctx.save();
        translateIso(ctx, -0.04, -0.04, 1.18);
        drawIsoBox(ctx, 0.82, 0.92, 0.80, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#0b111e",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });
        ctx.restore();

        // 5. Animated Isometric CRT Screen on +gx front-right face (z: 1.26 -> 1.88)
        drawIsoVerticalQuad(
            ctx,
            0.38, -0.34,
            0.38, 0.34,
            1.26, 1.88,
            { fill: this.tapFlash > 0.05 ? "#132c57" : "#081730", stroke: neon, lineWidth: 1.4 },
            (scrPt) => {
                const drawIsoSprite = (u: number, v: number, du: number, dv: number, color: string) => {
                    const p0 = scrPt(u - du * 0.5, v - dv * 0.5);
                    const p1 = scrPt(u + du * 0.5, v - dv * 0.5);
                    const p2 = scrPt(u + du * 0.5, v + dv * 0.5);
                    const p3 = scrPt(u - du * 0.5, v + dv * 0.5);
                    ctx.fillStyle = color;
                    ctx.beginPath();
                    ctx.moveTo(p0.x, p0.y);
                    ctx.lineTo(p1.x, p1.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.lineTo(p3.x, p3.y);
                    ctx.closePath();
                    ctx.fill();
                };

                ctx.strokeStyle = "rgba(56, 189, 248, 0.09)";
                ctx.lineWidth = 1;
                for (let row = 0.15; row < 1; row += 0.16) {
                    const l = scrPt(0, row);
                    const r = scrPt(1, row);
                    ctx.beginPath();
                    ctx.moveTo(l.x, l.y);
                    ctx.lineTo(r.x, r.y);
                    ctx.stroke();
                }

                const shipU = 0.5 + Math.sin(timeSec * 3.4) * 0.28;
                const invU = 0.5 + Math.cos(timeSec * 2.1) * 0.28;
                const laserV = 0.72 - ((timeSec * 2.6) % 1) * 0.48;

                drawIsoSprite(invU, 0.24, 0.18, 0.09, PROP_PALETTE.PINK);
                drawIsoSprite(invU - 0.11, 0.27, 0.05, 0.05, PROP_PALETTE.PINK);
                drawIsoSprite(invU + 0.11, 0.27, 0.05, 0.05, PROP_PALETTE.PINK);

                drawIsoSprite(shipU, 0.82, 0.18, 0.08, PROP_PALETTE.CYAN);
                drawIsoSprite(shipU, 0.75, 0.07, 0.06, PROP_PALETTE.CYAN);
                drawIsoSprite(shipU, laserV, 0.04, 0.10, PROP_PALETTE.MINT);

                const g0 = scrPt(0.08, 0);
                const g1 = scrPt(0.32, 0);
                const g2 = scrPt(0.16, 1);
                const g3 = scrPt(0.0, 1);
                ctx.fillStyle = `rgba(255, 255, 255, ${0.06 + this.tapFlash * 0.12})`;
                ctx.beginPath();
                ctx.moveTo(g0.x, g0.y);
                ctx.lineTo(g1.x, g1.y);
                ctx.lineTo(g2.x, g2.y);
                ctx.lineTo(g3.x, g3.y);
                ctx.closePath();
                ctx.fill();
            },
        );

        // 6. Joystick drawn AFTER monitor housing so it never gets occluded
        const stickBase = isoLocal(0.60, 0.22, 1.18);
        const stickTilt = highlight ? Math.sin(timeSec * 9) * 3 : 0;

        ctx.fillStyle = "#090e18";
        ctx.beginPath();
        ctx.ellipse(stickBase.x, stickBase.y, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(stickBase.x, stickBase.y);
        ctx.lineTo(stickBase.x + stickTilt, stickBase.y - 11);
        ctx.stroke();

        ctx.fillStyle = PROP_PALETTE.PINK;
        ctx.beginPath();
        ctx.arc(stickBase.x + stickTilt, stickBase.y - 12, 3.8, 0, Math.PI * 2);
        ctx.fill();

        // 7. Overhead Marquee Header Box (z: 1.98 -> 2.30)
        ctx.save();
        translateIso(ctx, 0.02, 0.02, 1.98);
        drawIsoBox(ctx, 0.94, 0.94, 0.32, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });
        ctx.restore();

        this.drawFrontRightPanel(ctx, 0.50, 2.03, 0.72, 0.22, PROP_PALETTE.PINK);

        // 8. Glowing Neon T-Molding Edge
        ctx.save();
        ctx.strokeStyle = neon;
        ctx.lineWidth = 2 + this.tapFlash;
        ctx.shadowColor = neon;
        ctx.shadowBlur = isFocused ? 10 : 4 + this.tapFlash * 6;

        const edgeX = 0.46;
        const edgeY = 0.46;
        const pts = [
            isoLocal(edgeX + 0.03, edgeY, 2.30),
            isoLocal(edgeX - 0.06, edgeY, 1.98),
            isoLocal(edgeX - 0.06, edgeY, 1.18),
            isoLocal(edgeX + 0.26, edgeY, 1.18),
            isoLocal(edgeX + 0.26, edgeY, 1.02),
            isoLocal(edgeX, edgeY, 1.02),
            isoLocal(edgeX, edgeY, 0),
        ];

        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
    }

    private drawFrontRightPanel(
        ctx: CanvasRenderingContext2D,
        gx: number,
        gzBottom: number,
        spanY: number,
        heightZ: number,
        fill: string,
        stroke?: string,
    ): void {
        const hy = spanY * 0.5;
        drawIsoVerticalQuad(ctx, gx, -hy, gx, hy, gzBottom, gzBottom + heightZ, {
            fill,
            stroke,
            lineWidth: 1.2,
        });
    }
}
