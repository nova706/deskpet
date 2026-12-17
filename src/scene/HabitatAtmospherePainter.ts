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

    private static readonly SUN_CONFIG = {
        DAWN_START_HOUR: 5.5,
        DAWN_END_HOUR: 7.5,
        DUSK_START_HOUR: 17.5,
        DUSK_END_HOUR: 19.5,
        NOON_REACH_BLOCKS: 4.6,
        HORIZON_EXTRA_REACH_BLOCKS: 5.8,
        LOW_SUN_EXPONENT: 1.3,
        MAX_SWEEP_RAD: 0.84,
        MIN_WALL_INWARD_BLOCKS: 1.4,
        NIGHT_REACH_BLOCKS: 2.4,
        NIGHT_GLOW_COLOR: "rgba(56, 189, 248, 0.55)",
    } as const;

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
        timeOfDay = 12,
    ): void {
        if (shafts.length === 0) return;

        const cfg = HabitatAtmospherePainter.SUN_CONFIG;
        const dawnBlend = this.smoothstep(cfg.DAWN_START_HOUR, cfg.DAWN_END_HOUR, timeOfDay);
        const duskBlend = 1 - this.smoothstep(cfg.DUSK_START_HOUR, cfg.DUSK_END_HOUR, timeOfDay);
        const daylightWeight = Math.min(dawnBlend, duskBlend);

        const daySpanHours = cfg.DUSK_END_HOUR - cfg.DAWN_START_HOUR;
        const dayT = Math.max(0, Math.min(1, (timeOfDay - cfg.DAWN_START_HOUR) / daySpanHours));
        const lowSunFactor = Math.pow(Math.abs(dayT - 0.5) * 2, cfg.LOW_SUN_EXPONENT);
        const dayReach = cfg.NOON_REACH_BLOCKS + lowSunFactor * cfg.HORIZON_EXTRA_REACH_BLOCKS;

        const screenAngle = (dayT - 0.5) * cfg.MAX_SWEEP_RAD;
        const sx = Math.sin(screenAngle);
        const sy = Math.cos(screenAngle);
        const sunVecX = (sy + sx) * 0.5 * dayReach;
        const sunVecY = (sy - sx) * 0.5 * dayReach;

        ctx.save();
        for (const shaft of shafts) {
            const isRightWall = shaft.wallSide === "RIGHT";
            const dayDeltaX = isRightWall ? Math.max(cfg.MIN_WALL_INWARD_BLOCKS, sunVecX) : sunVecX;
            const dayDeltaY = !isRightWall ? Math.max(cfg.MIN_WALL_INWARD_BLOCKS, sunVecY) : sunVecY;

            const nightDeltaX = isRightWall ? cfg.NIGHT_REACH_BLOCKS : 0;
            const nightDeltaY = !isRightWall ? cfg.NIGHT_REACH_BLOCKS : 0;

            const deltaX = nightDeltaX + (dayDeltaX - nightDeltaX) * daylightWeight;
            const deltaY = nightDeltaY + (dayDeltaY - nightDeltaY) * daylightWeight;

            const p0 = isoToScreen({ x: shaft.startA.x, y: shaft.startA.y, z: 0 }, width, height, cameraX, cameraY, zoom);
            const p1 = isoToScreen({ x: shaft.startB.x, y: shaft.startB.y, z: 0 }, width, height, cameraX, cameraY, zoom);
            const p2 = isoToScreen(
                { x: shaft.startB.x + deltaX, y: shaft.startB.y + deltaY, z: 0 },
                width,
                height,
                cameraX,
                cameraY,
                zoom,
            );
            const p3 = isoToScreen(
                { x: shaft.startA.x + deltaX, y: shaft.startA.y + deltaY, z: 0 },
                width,
                height,
                cameraX,
                cameraY,
                zoom,
            );

            const startMidX = (p0.x + p1.x) * 0.5;
            const startMidY = (p0.y + p1.y) * 0.5;
            const endMidX = (p2.x + p3.x) * 0.5;
            const endMidY = (p2.y + p3.y) * 0.5;

            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.lineTo(p3.x, p3.y);
            ctx.closePath();

            if (daylightWeight < 0.99) {
                const nightGrad = ctx.createLinearGradient(startMidX, startMidY, endMidX, endMidY);
                nightGrad.addColorStop(0, cfg.NIGHT_GLOW_COLOR);
                nightGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
                ctx.globalAlpha = shaft.alpha * (1 - daylightWeight);
                ctx.fillStyle = nightGrad;
                ctx.fill();
            }

            if (daylightWeight > 0.01) {
                const dayGrad = ctx.createLinearGradient(startMidX, startMidY, endMidX, endMidY);
                dayGrad.addColorStop(0, shaft.color);
                dayGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
                ctx.globalAlpha = shaft.alpha * daylightWeight;
                ctx.fillStyle = dayGrad;
                ctx.fill();
            }
        }
        ctx.restore();
    }

    private smoothstep(edge0: number, edge1: number, x: number): number {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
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
