import type { Vec3 } from "../../contracts/Grid3D";
import {
    PROP_PALETTE,
    type AtmosphereLightSource,
    type PropInteractionView,
    type PropRenderContext,
} from "../../contracts/HabitatProp";
import { BaseHabitatProp } from "../../scene/BaseHabitatProp";
import { drawIsoCylinder } from "../../scene/IsoCanvasHelper";
import { ISO_STAGE } from "../../scene/IsoProjection";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class ChargerProp extends BaseHabitatProp<ActivityChoreography> {
    readonly size: Vec3 = { x: 2, y: 2, z: 7 };
    override readonly dockInside = true;
    override readonly useYaw = 0;

    private tapFlash = 0;

    constructor(position: Vec3, flipped: boolean = false) {
        super(position, flipped);
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        ctx.lookAt(0, 0.08);
        return {
            bounceY: Math.sin(ctx.phase * 2.2) * 2.0,
            roll: 0,
            breathScale: Math.sin(ctx.phase * 2.2) * 0.025,
            squash: 0,
            eyeOverride: "LOVE_SQUINT",
            particleToSpawn: null,
        };
    }

    getLightSource(
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): AtmosphereLightSource {
        const active = isFocused || renderCtx.isCharging;
        const pulse = 0.8 + 0.2 * Math.sin(timeSec * 3.2);
        const center = this.getWorldCenter();
        return {
            x: center.x,
            y: center.y,
            z: 0,
            color: renderCtx.isCharging ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN,
            radius: active ? 96 : 64,
            intensity: (active ? 0.95 : 0.42) * pulse,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const zPx = ISO_STAGE.BLOCK_Z_PX;
        const active = isFocused || renderCtx.isCharging;
        const accent = renderCtx.isCharging ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN;
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

        const rx = 46;
        const ry = 23;
        const baseZBlocks = 0.5;
        const topZBlocks = 6.4;
        const baseZ = baseZBlocks * zPx;
        const topZ = topZBlocks * zPx;

        // 1. Soft 2:1 circular grounding shadow
        const shadow = ctx.createRadialGradient(2, 2, 6, 2, 2, rx + 12);
        shadow.addColorStop(0, "rgba(0, 0, 0, 0.56)");
        shadow.addColorStop(0.7, "rgba(0, 0, 0, 0.28)");
        shadow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.ellipse(2, 2, rx + 12, ry + 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2. Bottom Cylindrical Pedestal Base with Glowing Status Band
        drawIsoCylinder(ctx, rx + 4, 0, baseZBlocks, {
            top: PROP_PALETTE.BODY_LIGHT,
            side: PROP_PALETTE.BODY_MID,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.6,
            rimColor: accent,
            rimAlpha: 0.65 + this.tapFlash * 0.35,
        });

        // Recessed induction core pad + glowing inner ring
        ctx.fillStyle = "#060c18";
        ctx.strokeStyle = accent;
        ctx.lineWidth = active || this.tapFlash > 0.1 ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.ellipse(0, -baseZ, rx - 8, ry - 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = PROP_PALETTE.VIOLET;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, -baseZ, rx - 18, ry - 9, 0, 0, Math.PI * 2);
        ctx.stroke();

        // 3. Translucent Cylindrical Glass Chamber + Core Plasma Beam
        const beamRx = rx - 4;
        const beamRy = ry - 2;
        const pulse = (active ? 0.28 + 0.10 * Math.sin(timeSec * 2.8) : 0.12) + this.tapFlash * 0.28;
        const coreBeam = ctx.createLinearGradient(0, -baseZ, 0, -topZ);
        coreBeam.addColorStop(0, `rgba(56, 189, 248, ${pulse * 1.4})`);
        coreBeam.addColorStop(0.5, `rgba(52, 211, 153, ${pulse * 0.65})`);
        coreBeam.addColorStop(1, `rgba(56, 189, 248, ${pulse * 1.3})`);

        ctx.fillStyle = coreBeam;
        ctx.beginPath();
        ctx.ellipse(0, -topZ, beamRx, beamRy, 0, Math.PI, 0, false);
        ctx.lineTo(beamRx, -baseZ);
        ctx.ellipse(0, -baseZ, beamRx, beamRy, 0, 0, Math.PI, false);
        ctx.closePath();
        ctx.fill();

        // Glass cylindrical edge sheen lines
        ctx.strokeStyle = "rgba(186, 230, 253, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-(rx - 5), -baseZ - 2);
        ctx.lineTo(-(rx - 5), -topZ + 2);
        ctx.moveTo(rx - 5, -baseZ - 2);
        ctx.lineTo(rx - 5, -topZ + 2);
        ctx.stroke();

        // Segmented Structural Side Struts with Glowing Nodes
        for (const sx of [-(rx + 2), rx - 5]) {
            ctx.fillStyle = PROP_PALETTE.BODY_MID;
            ctx.strokeStyle = PROP_PALETTE.STROKE;
            ctx.lineWidth = 1.4;
            ctx.fillRect(sx, -topZ, 7, topZ - baseZ);
            ctx.strokeRect(sx, -topZ, 7, topZ - baseZ);

            ctx.fillStyle = accent;
            for (const frac of [0.25, 0.5, 0.75]) {
                const ny = -baseZ - (topZ - baseZ) * frac;
                ctx.fillRect(sx + 2, ny - 2, 3, 4);
            }
        }

        // Back-half rising energy rings & floating sparks
        this.drawEnergyRings(ctx, timeSec, active || this.tapFlash > 0.15, true, rx - 4, ry - 2, baseZ + 8, topZ - 14, accent);
        this.drawRisingSparks(ctx, timeSec, active, rx - 12, baseZ + 10, topZ - 16, accent);

        // 4. Top Cylindrical Emitter Cap
        this.drawTopEmitterCap(ctx, rx, ry, topZBlocks, topZ, accent);
    }

    drawActiveOverlay(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        if (!renderCtx.isCharging && !(isFocused && renderCtx.isPropDocked)) return;

        const zPx = ISO_STAGE.BLOCK_Z_PX;
        const active = isFocused || renderCtx.isCharging;
        const accent = renderCtx.isCharging ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN;

        const rx = 46;
        const ry = 23;
        const baseZ = 0.5 * zPx;
        const topZBlocks = 6.4;
        const topZ = topZBlocks * zPx;

        this.drawEnergyRings(ctx, timeSec, active, false, rx - 4, ry - 2, baseZ + 8, topZ - 14, accent);

        ctx.save();
        ctx.strokeStyle = "rgba(186, 230, 253, 0.26)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-(rx - 10), -baseZ - 8);
        ctx.lineTo(-(rx - 10), -topZ + 8);
        ctx.stroke();
        ctx.restore();

        // Redraw Top Emitter Cap in foreground so it caps the chamber cleanly above Orb Bot
        this.drawTopEmitterCap(ctx, rx, ry, topZBlocks, topZ, accent);
    }

    private drawTopEmitterCap(
        ctx: CanvasRenderingContext2D,
        rx: number,
        ry: number,
        topZBlocks: number,
        topZ: number,
        accent: string,
    ): void {
        const capH = 12;
        drawIsoCylinder(ctx, rx + 5, topZBlocks, 7.0, {
            top: PROP_PALETTE.BODY_LIGHT,
            side: PROP_PALETTE.BODY_MID,
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.6,
            rimColor: accent,
            rimAlpha: 0.75 + this.tapFlash * 0.25,
        });

        ctx.fillStyle = "#070d1a";
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, -topZ - capH, rx - 10, ry - 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 1.2;
        for (const angle of [0.35, Math.PI - 0.35, Math.PI + 0.35, -0.35]) {
            const x1 = Math.cos(angle) * (rx - 10);
            const y1 = -topZ - capH + Math.sin(angle) * (ry - 5);
            const x2 = Math.cos(angle) * (rx + 4);
            const y2 = -topZ - capH + Math.sin(angle) * (ry + 2);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
        }

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.ellipse(0, -topZ - capH, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    private drawEnergyRings(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        active: boolean,
        backHalf: boolean,
        rx: number,
        ry: number,
        yStart: number,
        yEnd: number,
        color: string,
    ): void {
        const ringCount = active ? 3 : 1;
        const speed = active ? 0.52 : 0.22;

        ctx.save();
        ctx.strokeStyle = color;
        for (let i = 0; i < ringCount; i++) {
            const p = (timeSec * speed + i / ringCount) % 1;
            const y = -(yStart + p * (yEnd - yStart));
            const alpha = Math.sin(p * Math.PI) * (active ? 0.72 : 0.26);

            ctx.globalAlpha = alpha;
            ctx.lineWidth = active ? 2.2 : 1.4;
            ctx.beginPath();
            ctx.ellipse(0, y, rx, ry, 0, backHalf ? Math.PI : 0, backHalf ? Math.PI * 2 : Math.PI, false);
            ctx.stroke();
        }
        ctx.restore();
    }

    private drawRisingSparks(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        active: boolean,
        spreadX: number,
        yStart: number,
        yEnd: number,
        color: string,
    ): void {
        const count = active ? 8 : 3;

        ctx.save();
        ctx.fillStyle = color;

        for (let i = 0; i < count; i++) {
            const p = (timeSec * (0.45 + (i % 3) * 0.14) + i * 0.37) % 1;
            const angle = i * 2.1 + timeSec * 1.8;
            const sx = Math.cos(angle) * (spreadX * (0.45 + (i % 3) * 0.22));
            const sy = -(yStart + p * (yEnd - yStart));
            const alpha = Math.sin(p * Math.PI) * (active ? 0.85 : 0.35);
            ctx.globalAlpha = alpha;
            ctx.fillRect(sx - 1.2, sy - 1.2, 2.4, 2.4);
        }

        ctx.restore();
    }
}
