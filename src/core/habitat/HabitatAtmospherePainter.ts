import { ATMOSPHERE_CONFIG, FloorLightShaft, type AtmosphereLightSource } from "../contracts/HabitatProp";
import { computeIsoDepth, ISO_STAGE, isoToScreen, type IsoPoint } from "./IsoProjection";

interface DustMote {
    gx: number;
    gy: number;
    gz: number;
    phase: number;
    speedScale: number;
    size: number;
}

export class HabitatAtmospherePainter {
    private timeSec = 0;
    private readonly motes: DustMote[] = [];

    constructor() {
        for (let i = 0; i < ATMOSPHERE_CONFIG.DUST_COUNT; i++) {
            this.motes.push({
                gx: 0.4 + ((i * 1.93) % (ISO_STAGE.GRID_W - 0.8)),
                gy: 0.4 + ((i * 2.41) % (ISO_STAGE.GRID_D - 0.8)),
                gz: 0.25 + ((i * 0.77) % (ISO_STAGE.WALL_HEIGHT - 0.6)),
                phase: i * 1.9,
                speedScale: 0.65 + (i % 4) * 0.2,
                size: i % 3 === 0 ? 2.0 : 1.3,
            });
        }
    }

    update(dtSec: number): void {
        this.timeSec += dtSec;
        for (const m of this.motes) {
            m.gz += ATMOSPHERE_CONFIG.DUST_SPEED_Z * m.speedScale * dtSec;
            m.gx += Math.sin(this.timeSec * 0.7 + m.phase) * 0.04 * dtSec;
            m.gy += Math.cos(this.timeSec * 0.6 + m.phase) * 0.04 * dtSec;
            if (m.gz > ISO_STAGE.WALL_HEIGHT - 0.2) {
                m.gz = 0.2;
            }
        }
    }

    drawFloorBounceLights(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
        petPos: IsoPoint,
        petAccentColor: string,
        propLights: readonly AtmosphereLightSource[],
    ): void {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        const heightFade = Math.max(0.35, 1 - petPos.gz * 0.35);
        this.drawIsoFloorPool(
            ctx,
            width,
            height,
            cameraX,
            cameraY,
            zoom,
            petPos.gx,
            petPos.gy,
            petAccentColor,
            78,
            ATMOSPHERE_CONFIG.ORB_BOUNCE_ALPHA * heightFade,
        );

        for (const light of propLights) {
            this.drawIsoFloorPool(
                ctx,
                width,
                height,
                cameraX,
                cameraY,
                zoom,
                light.gx,
                light.gy,
                light.color,
                light.radius,
                ATMOSPHERE_CONFIG.PROP_BOUNCE_ALPHA * light.intensity,
            );
        }

        ctx.restore();
    }

    drawFloorLightShafts(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
        shafts: readonly FloorLightShaft[],
    ): void {
        if (shafts.length === 0) return;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        for (const s of shafts) {
            if (s.alpha <= 0.005) continue;
            const p0 = isoToScreen({ gx: s.startA.gx, gy: s.startA.gy, gz: 0 }, width, height, cameraX, cameraY, zoom);
            const p1 = isoToScreen({ gx: s.startB.gx, gy: s.startB.gy, gz: 0 }, width, height, cameraX, cameraY, zoom);
            const e0 = isoToScreen(
                { gx: s.startA.gx + s.deltaGx, gy: s.startA.gy + s.deltaGy, gz: 0 },
                width,
                height,
                cameraX,
                cameraY,
                zoom,
            );
            const e1 = isoToScreen(
                { gx: s.startB.gx + s.deltaGx, gy: s.startB.gy + s.deltaGy, gz: 0 },
                width,
                height,
                cameraX,
                cameraY,
                zoom,
            );

            const midStartX = (p0.x + p1.x) * 0.5;
            const midStartY = (p0.y + p1.y) * 0.5;
            const midEndX = (e0.x + e1.x) * 0.5;
            const midEndY = (e0.y + e1.y) * 0.5;

            const grad = ctx.createLinearGradient(midStartX, midStartY, midEndX, midEndY);
            const a0 = Math.min(255, Math.round(s.alpha * 255)).toString(16).padStart(2, "0");
            const a1 = Math.min(255, Math.round(s.alpha * 0.35 * 255)).toString(16).padStart(2, "0");
            grad.addColorStop(0, `${s.color}${a0}`);
            grad.addColorStop(0.55, `${s.color}${a1}`);
            grad.addColorStop(1, "rgba(0, 0, 0, 0)");

            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.lineTo(e1.x, e1.y);
            ctx.lineTo(e0.x, e0.y);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    }

    drawDustMotes(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
        petDepth: number,
        foregroundPass: boolean,
        accentColor: string,
    ): void {
        ctx.save();
        for (const m of this.motes) {
            const isForeground = computeIsoDepth(m) > petDepth;
            if (isForeground !== foregroundPass) continue;

            const proj = isoToScreen(m, width, height, cameraX, cameraY, zoom);
            if (proj.x < -10 || proj.x > width + 10 || proj.y < -10 || proj.y > height + 10) continue;

            const twinkle = 0.35 + 0.65 * Math.sin(this.timeSec * 1.8 + m.phase);
            const r = Math.max(1, m.size * zoom);

            ctx.globalAlpha = (foregroundPass ? 0.25 : 0.16) * twinkle;
            ctx.fillStyle = foregroundPass ? accentColor : "#cbe8ff";
            ctx.fillRect(proj.x - r * 0.5, proj.y - r * 0.5, r, r);
        }
        ctx.restore();
    }

    private drawIsoFloorPool(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
        gx: number,
        gy: number,
        hexColor: string,
        baseRadius: number,
        alpha: number,
    ): void {
        if (alpha <= 0.005) return;
        const proj = isoToScreen({ gx, gy, gz: 0 }, width, height, cameraX, cameraY, zoom);
        const rx = baseRadius * zoom;
        if (proj.x + rx < 0 || proj.x - rx > width) return;

        const ry = rx * 0.5;
        const alphaByte = Math.min(255, Math.round(alpha * 255))
            .toString(16)
            .padStart(2, "0");

        const grad = ctx.createRadialGradient(proj.x, proj.y, 2, proj.x, proj.y, rx);
        grad.addColorStop(0, `${hexColor}${alphaByte}`);
        grad.addColorStop(1, "rgba(0,0,0,0)");

        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.scale(1, ry / Math.max(1, rx));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
