import type { Vec3 } from "../../contracts/Grid3D";
import {
    PROP_PALETTE,
    type PropInteractionView,
    type PropRenderContext,
} from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import {
    drawIsoBox,
    drawIsoDiamond,
    drawIsoVerticalQuad,
    translateIso,
} from "../../scene/IsoCanvasHelper";
import { isoLocal } from "../../scene/IsoProjection";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class ArcadeProp extends BaseHabitatProp<ActivityChoreography> {
    readonly size: Vec3 = { x: 2, y: 2, z: 7 };
    private tapFlash = 0;

    constructor(position: Vec3) {
        super(position);
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        const sweep = Math.sin(ctx.phase * 4.5) * 0.18;
        ctx.lookAt(ctx.baseYaw + sweep, -0.18 + Math.cos(ctx.phase * 3.0) * 0.06);

        return {
            bounceY: -Math.abs(Math.sin(ctx.phase * 6.5)) * 5.5,
            roll: Math.sin(ctx.phase * 5.0) * 0.1,
            breathScale: 0,
            squash: 0,
            eyeOverride: "HAPPY_POP",
            particleToSpawn: null,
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

        // 1. Isometric floor shadow (2x2 blocks)
        ctx.save();
        ctx.translate(4, 4);
        drawIsoDiamond(ctx, 1.75, 1.65, "rgba(0, 0, 0, 0.48)");
        ctx.restore();

        // 2. Lower Cabinet Body (z: 0 -> 3.0 blocks, facing +x front-right)
        drawIsoBox(ctx, 1.45, 1.45, 3.0, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#111a2e",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        // Coin door recess & glowing slots on the +x front-right face
        this.drawFrontRightPanel(ctx, 0.73, 0.65, 0.80, 2.0, "#090e18", "#263754");
        this.drawFrontRightPanel(ctx, 0.73, 1.25, 0.13, 0.34, PROP_PALETTE.AMBER);
        this.drawFrontRightPanel(ctx, 0.73, 1.75, 0.13, 0.34, PROP_PALETTE.AMBER);

        // 3. Protruding Control Deck (z: 2.9 -> 3.35 blocks, centered on y = 0)
        ctx.save();
        translateIso(ctx, 0.22, 0, 2.9);
        drawIsoBox(ctx, 1.80, 1.48, 0.45, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });

        const btn1 = isoLocal(0.68, -0.34, 0.45);
        const btn2 = isoLocal(0.76, -0.08, 0.45);

        ctx.fillStyle = PROP_PALETTE.CYAN;
        ctx.beginPath();
        ctx.ellipse(btn1.x, btn1.y, 4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = PROP_PALETTE.MINT;
        ctx.beginPath();
        ctx.ellipse(btn2.x, btn2.y, 4, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 4. Upper Monitor Housing (z: 3.35 -> 5.65 blocks)
        ctx.save();
        translateIso(ctx, -0.06, -0.06, 3.35);
        drawIsoBox(ctx, 1.28, 1.44, 2.30, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: "#0b111e",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });
        ctx.restore();

        // 5. Animated Isometric CRT Screen on +x front-right face (z: 3.55 -> 5.35 blocks)
        drawIsoVerticalQuad(
            ctx,
            0.59, -0.54,
            0.59, 0.54,
            3.55, 5.35,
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
        const stickBase = isoLocal(0.92, 0.34, 3.35);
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

        // 7. Overhead Marquee Header Box (z: 5.65 -> 6.60 blocks)
        ctx.save();
        translateIso(ctx, 0.03, 0.03, 5.65);
        drawIsoBox(ctx, 1.46, 1.46, 0.95, {
            top: PROP_PALETTE.BODY_LIGHT,
            left: PROP_PALETTE.BODY_MID,
            right: PROP_PALETTE.BODY_DARK,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.5,
        });
        ctx.restore();

        this.drawFrontRightPanel(ctx, 0.77, 5.80, 1.12, 0.65, PROP_PALETTE.PINK);

        // 8. Glowing Neon T-Molding Edge
        ctx.save();
        ctx.strokeStyle = neon;
        ctx.lineWidth = 2 + this.tapFlash;
        ctx.shadowColor = neon;
        ctx.shadowBlur = isFocused ? 10 : 4 + this.tapFlash * 6;

        const edgeX = 0.72;
        const edgeY = 0.72;
        const pts = [
            isoLocal(edgeX + 0.04, edgeY, 6.60),
            isoLocal(edgeX - 0.08, edgeY, 5.65),
            isoLocal(edgeX - 0.08, edgeY, 3.35),
            isoLocal(edgeX + 0.40, edgeY, 3.35),
            isoLocal(edgeX + 0.40, edgeY, 2.90),
            isoLocal(edgeX, edgeY, 2.90),
            isoLocal(edgeX, edgeY, 0),
        ];

        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
    }

    private drawFrontRightPanel(
        ctx: CanvasRenderingContext2D,
        x: number,
        zBottom: number,
        spanY: number,
        heightZ: number,
        fill: string,
        stroke?: string,
    ): void {
        const hy = spanY * 0.5;
        drawIsoVerticalQuad(ctx, x, -hy, x, hy, zBottom, zBottom + heightZ, {
            fill,
            stroke,
            lineWidth: 1.2,
        });
    }
}
