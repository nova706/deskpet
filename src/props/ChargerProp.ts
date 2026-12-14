import {
    BaseHabitatProp,
    PROP_PALETTE,
    type AtmosphereLightSource,
    type IsoPlacement,
    type PropInteractionView,
    type PropRenderContext,
} from "../core/contracts/HabitatProp";
import { ISO_STAGE } from "../core/habitat/IsoProjection";
import type { ActivityChoreography } from "../pets/orb-bot/render/OrbActivityChoreographer";

export class ChargerProp extends BaseHabitatProp<ActivityChoreography> {
    public readonly footprint = { spanX: 1.05, spanY: 1.05, heightZ: 2.35 };
    private particleTimer = 2.0;
    private tapFlash = 0;

    constructor(placement: IsoPlacement) {
        super({
            inspectOffset: { dgx: 0.95, dgy: 0.95, dgz: 0.55 },
            useOffset: { dgx: 0.02, dgy: 0.02, dgz: 0.65 },
            useYaw: 0,
            ...placement,
        });
    }

    onTap(): void {
        this.tapFlash = 1;
    }

    getLightSource(_timeSec: number, isFocused: boolean, renderCtx: PropRenderContext): AtmosphereLightSource {
        const active = isFocused || renderCtx.isCharging;
        return {
            gx: this.gx,
            gy: this.gy,
            gz: this.gz,
            color: renderCtx.isCharging ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN,
            radius: 105,
            intensity: (active ? 1.0 : 0.48) + this.tapFlash * 0.65,
        };
    }

    enterInteraction(): void {
        this.particleTimer = 1.8;
    }

    updateInteraction(ctx: PropInteractionView): ActivityChoreography {
        this.particleTimer -= ctx.dtSec;
        let particleToSpawn: { symbol: string; color: string } | null = null;
        if (this.particleTimer <= 0) {
            this.particleTimer = 2.2;
            particleToSpawn = { symbol: "⚡", color: "#38bdf8" };
        }

        return {
            bounceY: Math.sin(ctx.phase * 2.2) * 2.5,
            roll: Math.sin(ctx.phase * 1.4) * 0.05,
            breathScale: Math.sin(ctx.phase * 2.4) * 0.015,
            squash: 0,
            eyeOverride: "CURIOUS",
            particleToSpawn,
        };
    }

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        const zPx = ISO_STAGE.TILE_HALF_H * 2;
        const active = isFocused || renderCtx.isCharging;
        const accent = renderCtx.isCharging ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN;
        this.tapFlash = Math.max(0, this.tapFlash - 0.05);

        const rx = 42;
        const ry = 21;
        const baseZ = 0.18 * zPx;
        const topZ = 2.22 * zPx;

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
        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, -baseZ, rx + 4, ry + 2, 0, 0, Math.PI);
        ctx.lineTo(-(rx + 4), 0);
        ctx.ellipse(0, 0, rx + 4, ry + 2, 0, Math.PI, 0, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing status strip along the front pedestal rim
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        ctx.globalAlpha = 0.65 + this.tapFlash * 0.35;
        ctx.beginPath();
        ctx.ellipse(0, -baseZ * 0.45, rx + 4.2, ry + 2.1, 0, Math.PI * 0.15, Math.PI * 0.85);
        ctx.stroke();
        ctx.restore();

        // Top deck of bottom pedestal
        ctx.fillStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.beginPath();
        ctx.ellipse(0, -baseZ, rx + 4, ry + 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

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

        // 3. Translucent Cylindrical Glass Chamber + Core Plasma Beam (curved to match circular top & bottom caps)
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

            // Tech joint notches & mini LED pips on struts
            ctx.fillStyle = accent;
            for (const frac of [0.25, 0.5, 0.75]) {
                const ny = -baseZ - (topZ - baseZ) * frac;
                ctx.fillRect(sx + 2, ny - 2, 3, 4);
            }
        }

        // Back-half rising energy rings & floating sparks
        this.drawEnergyRings(ctx, timeSec, active || this.tapFlash > 0.15, true, rx - 4, ry - 2, baseZ + 8, topZ - 14, accent);
        this.drawRisingSparks(ctx, timeSec, active, rx - 12, baseZ + 10, topZ - 16, accent);

        // 4. Top Cylindrical Emitter Cap with Detailed Induction Crown
        const capH = 14;
        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.strokeStyle = PROP_PALETTE.STROKE;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, -topZ - capH, rx + 5, ry + 2.5, 0, 0, Math.PI);
        ctx.lineTo(-(rx + 5), -topZ);
        ctx.ellipse(0, -topZ, rx + 5, ry + 2.5, 0, Math.PI, 0, true);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing accent ring around the top cap rim
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.globalAlpha = 0.75 + this.tapFlash * 0.25;
        ctx.beginPath();
        ctx.ellipse(0, -topZ - capH * 0.45, rx + 5.2, ry + 2.6, 0, Math.PI * 0.12, Math.PI * 0.88);
        ctx.stroke();
        ctx.restore();

        // Top deck surface
        ctx.fillStyle = PROP_PALETTE.BODY_LIGHT;
        ctx.beginPath();
        ctx.ellipse(0, -topZ - capH, rx + 5, ry + 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Recessed top emitter core + glowing ring + central lens
        ctx.fillStyle = "#070d1a";
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, -topZ - capH, rx - 10, ry - 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Radial cooling fins on top cap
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

        // Glowing center emitter core
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.ellipse(0, -topZ - capH, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    drawActiveOverlay(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void {
        if (!renderCtx.isCharging && !(isFocused && renderCtx.isPropDocked)) return;
        const zPx = ISO_STAGE.TILE_HALF_H * 2;
        const active = isFocused || renderCtx.isCharging;
        const accent = renderCtx.isCharging ? PROP_PALETTE.MINT : PROP_PALETTE.CYAN;
        this.drawEnergyRings(ctx, timeSec, active, false, 38, 19, 0.18 * zPx + 8, 2.22 * zPx - 14, accent);
    }

    private drawRisingSparks(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        active: boolean,
        spreadX: number,
        minY: number,
        maxY: number,
        color: string,
    ): void {
        const count = active ? 8 : 4;
        const travelH = maxY - minY;
        ctx.save();
        ctx.fillStyle = color;

        for (let i = 0; i < count; i++) {
            const frac = ((timeSec * (active ? 0.55 : 0.28) + i * 0.37) % 1);
            const y = -(minY + frac * travelH);
            const x = Math.sin(i * 2.4 + frac * 5) * spreadX;
            const alpha = Math.sin(frac * Math.PI) * (active ? 0.85 : 0.45);
            ctx.globalAlpha = alpha;
            ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
        }
        ctx.restore();
    }

    private drawEnergyRings(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        active: boolean,
        backHalf: boolean,
        rx: number,
        ry: number,
        minY: number,
        maxY: number,
        color: string,
    ): void {
        const ringCount = 4;
        const speed = active ? 0.72 : 0.34;
        const phase = (timeSec * speed) % 1;
        const travelH = maxY - minY;

        ctx.save();
        ctx.lineWidth = (active ? 2.2 : 1.6) + this.tapFlash * 0.8;

        if (active && !backHalf) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 9;
        }

        for (let i = 0; i < ringCount; i++) {
            const frac = (i / ringCount + phase) % 1;
            const y = -(minY + frac * travelH);
            const fade = Math.sin(frac * Math.PI);
            const alpha = Math.min(
                1,
                fade * (backHalf ? (active ? 0.38 : 0.18) : active ? 0.9 : 0.45) +
                this.tapFlash * 0.3,
            );

            ctx.strokeStyle = color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.ellipse(
                0,
                y,
                rx,
                ry,
                0,
                backHalf ? Math.PI : 0,
                backHalf ? Math.PI * 2 : Math.PI,
            );

            ctx.stroke();
        }

        ctx.restore();
    }
}
