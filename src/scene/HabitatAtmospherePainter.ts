import { Vec3 } from "../contracts/Grid3D";
import { ATMOSPHERE_CONFIG, FloorLightShaft, type AtmosphereLightSource } from "../contracts/HabitatProp";
import { computeIsoDepth, ISO_STAGE, isoToScreen } from "./IsoProjection";

interface DustMote {
    x: number;
    y: number;
    z: number;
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
                x: 0.6 + ((i * 2.89) % (ISO_STAGE.GRID_W - 1.2)),
                y: 0.6 + ((i * 3.61) % (ISO_STAGE.GRID_D - 1.2)),
                z: 0.6 + ((i * 2.19) % (ISO_STAGE.WALL_HEIGHT - 1.5)),
                phase: i * 1.9,
                speedScale: 0.65 + (i % 4) * 0.2,
                size: i % 3 === 0 ? 2.0 : 1.3,
            });
        }
    }

    update(dtSec: number): void {
        this.timeSec += dtSec;
        for (const m of this.motes) {
            m.z += ATMOSPHERE_CONFIG.DUST_SPEED_Z * m.speedScale * dtSec;
            m.x += Math.sin(this.timeSec * 0.7 + m.phase) * 0.06 * dtSec;
            m.y += Math.cos(this.timeSec * 0.6 + m.phase) * 0.06 * dtSec;
            if (m.z > ISO_STAGE.WALL_HEIGHT - 0.5) {
                m.z = 0.5;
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
        petPos: Vec3,
        petAccentColor: string,
        propLights: readonly AtmosphereLightSource[],
    ): void {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        const heightFade = Math.max(0.35, 1 - petPos.z * 0.35);
        this.drawIsoFloorPool(
            ctx,
            width,
            height,
            cameraX,
            cameraY,
            zoom,
            petPos.x,
            petPos.y,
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
                light.x,
                light.y,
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
            const p0 = isoToScreen({ x: s.startA.x, y: s.startA.y, z: 0 }, width, height, cameraX, cameraY, zoom);
            const p1 = isoToScreen({ x: s.startB.x, y: s.startB.y, z: 0 }, width, height, cameraX, cameraY, zoom);
            const e0 = isoToScreen(
                { x: s.startA.x + s.deltaX, y: s.startA.y + s.deltaY, z: 0 },
                width,
                height,
                cameraX,
                cameraY,
                zoom,
            );
            const e1 = isoToScreen(
                { x: s.startB.x + s.deltaX, y: s.startB.y + s.deltaY, z: 0 },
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
        x: number,
        y: number,
        hexColor: string,
        baseRadius: number,
        alpha: number,
    ): void {
        if (alpha <= 0.005) return;
        const proj = isoToScreen({ x, y, z: 0 }, width, height, cameraX, cameraY, zoom);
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
