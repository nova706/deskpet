import { projectEnclosurePoint, ROOM_HALF_WIDTH } from "./HabitatLayout";
import { ATMOSPHERE_CONFIG, AtmosphereLightSource, PROP_PALETTE } from "../contracts/HabitatProp";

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
                x: ((i * 1.73) % (ROOM_HALF_WIDTH * 1.8)) - ROOM_HALF_WIDTH * 0.9,
                y: ((i * 0.61) % 1.7) - 0.85,
                z: 0.08 + ((i * 0.37) % 0.86),
                phase: i * 1.9,
                speedScale: 0.65 + (i % 4) * 0.2,
                size: i % 3 === 0 ? 1.8 : 1.2,
            });
        }
    }

    update(dtSec: number): void {
        this.timeSec += dtSec;
        for (const m of this.motes) {
            m.y += ATMOSPHERE_CONFIG.DUST_SPEED_Y * m.speedScale * dtSec;
            m.x += Math.sin(this.timeSec * 0.7 + m.phase) * ATMOSPHERE_CONFIG.DUST_DRIFT_X * dtSec;
            if (m.y < -0.92) {
                m.y = 0.92;
            }
        }
    }

    /** Drawn after the room shell and before backdrop props */
    drawCeilingFixturesAndCables(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
    ): void {
        ctx.save();

        // 1. Draped overhead conduit cables along the upper back wall seam (z = 0.02)
        const cableAnchors = [-2.4, -1.2, 0.0, 1.2, 2.4];
        ctx.strokeStyle = "#0a0f1a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < cableAnchors.length - 1; i++) {
            const p0 = projectEnclosurePoint({ x: cableAnchors[i], y: -1, z: 0.02 }, width, height, cameraX);
            const p1 = projectEnclosurePoint({ x: cableAnchors[i + 1], y: -1, z: 0.02 }, width, height, cameraX);
            const midX = (p0.x + p1.x) * 0.5;
            const sagY = Math.max(p0.y, p1.y) + 12 * p0.depthScale;
            if (i === 0) ctx.moveTo(p0.x, p0.y);
            ctx.quadraticCurveTo(midX, sagY, p1.x, p1.y);
        }
        ctx.stroke();

        // 2. Recessed lo-fi ceiling light strips at mid-depth (z = 0.38)
        for (const fx of ATMOSPHERE_CONFIG.CEILING_FIXTURE_XS) {
            const pLeft = projectEnclosurePoint({ x: fx - 0.24, y: -1, z: 0.38 }, width, height, cameraX);
            const pRight = projectEnclosurePoint({ x: fx + 0.24, y: -1, z: 0.38 }, width, height, cameraX);
            if (pRight.x < -30 || pLeft.x > width + 30) continue;

            const w = pRight.x - pLeft.x;
            const h = Math.max(2, 3.5 * pLeft.depthScale);

            // Housing
            ctx.fillStyle = PROP_PALETTE.BODY_DARK;
            ctx.fillRect(pLeft.x - 2, pLeft.y, w + 4, h + 2);

            // Soft cyan diffuser bar
            ctx.fillStyle = "rgba(56, 189, 248, 0.42)";
            ctx.fillRect(pLeft.x, pLeft.y + 1, w, h * 0.65);

            // Subtle downward light cone wash
            const coneGrad = ctx.createLinearGradient(0, pLeft.y, 0, pLeft.y + 68 * pLeft.depthScale);
            coneGrad.addColorStop(0, "rgba(56, 189, 248, 0.07)");
            coneGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
            ctx.fillStyle = coneGrad;
            ctx.beginPath();
            ctx.moveTo(pLeft.x, pLeft.y + h);
            ctx.lineTo(pRight.x, pRight.y + h);
            ctx.lineTo(pRight.x + 28 * pLeft.depthScale, pRight.y + 68 * pLeft.depthScale);
            ctx.lineTo(pLeft.x - 28 * pLeft.depthScale, pLeft.y + 68 * pLeft.depthScale);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    }

    /** Drawn on the floor plane before props and orb to unify bounce lighting */
    drawFloorBounceLights(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        orbPos: { x: number; y: number; z: number },
        orbAccentColor: string,
        propLights: readonly AtmosphereLightSource[],
    ): void {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        // 1. Orb Bot's dynamic accent bounce on the floor directly beneath it
        const heightFade = Math.max(0.3, 1 - Math.max(0, 0.85 - orbPos.y) * 0.5);
        this.drawFloorPool(
            ctx,
            width,
            height,
            cameraX,
            orbPos.x,
            orbPos.z,
            orbAccentColor,
            92,
            ATMOSPHERE_CONFIG.ORB_BOUNCE_ALPHA * heightFade,
        );

        // 2. Active prop bounce pools + subtle vertical wall wash
        for (const light of propLights) {
            this.drawFloorPool(
                ctx,
                width,
                height,
                cameraX,
                light.x,
                light.z,
                light.color,
                light.radius,
                ATMOSPHERE_CONFIG.PROP_BOUNCE_ALPHA * light.intensity,
            );
            this.drawWallWash(
                ctx,
                width,
                height,
                cameraX,
                light.x,
                light.z,
                light.color,
                light.radius * 0.95,
                ATMOSPHERE_CONFIG.PROP_BOUNCE_ALPHA * 0.55 * light.intensity,
            );
        }

        ctx.restore();
    }

    private drawWallWash(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        worldX: number,
        worldZ: number,
        hexColor: string,
        baseRadius: number,
        alpha: number,
    ): void {
        if (alpha <= 0.005) return;
        const wallProj = projectEnclosurePoint({ x: worldX, y: 0.35, z: worldZ }, width, height, cameraX);
        const r = baseRadius * wallProj.depthScale;
        if (wallProj.x + r < 0 || wallProj.x - r > width) return;

        const alphaByte = Math.min(255, Math.round(alpha * 255))
            .toString(16)
            .padStart(2, "0");

        const grad = ctx.createRadialGradient(wallProj.x, wallProj.y, 4, wallProj.x, wallProj.y, r);
        grad.addColorStop(0, `${hexColor}${alphaByte}`);
        grad.addColorStop(1, "rgba(0,0,0,0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(wallProj.x, wallProj.y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    /** Draws either background motes (z <= orbZ) or foreground motes (z > orbZ) */
    drawDustMotes(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        orbZ: number,
        foregroundPass: boolean,
        accentColor: string,
    ): void {
        ctx.save();
        for (const m of this.motes) {
            const isForeground = m.z > orbZ;
            if (isForeground !== foregroundPass) continue;

            const proj = projectEnclosurePoint({ x: m.x, y: m.y, z: m.z }, width, height, cameraX);
            if (proj.x < -10 || proj.x > width + 10) continue;

            const twinkle = 0.35 + 0.65 * Math.sin(this.timeSec * 1.8 + m.phase);
            const r = Math.max(0.8, m.size * proj.depthScale);

            ctx.globalAlpha = (foregroundPass ? 0.24 : 0.16) * twinkle;
            ctx.fillStyle = m.z > 0.6 ? accentColor : "#cbe8ff";
            ctx.fillRect(proj.x - r * 0.5, proj.y - r * 0.5, r, r);
        }
        ctx.restore();
    }

    private drawFloorPool(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        worldX: number,
        worldZ: number,
        hexColor: string,
        baseRadius: number,
        alpha: number,
    ): void {
        if (alpha <= 0.005) return;
        const floorProj = projectEnclosurePoint({ x: worldX, y: 1.0, z: worldZ }, width, height, cameraX);
        const rx = baseRadius * floorProj.depthScale;
        if (floorProj.x + rx < 0 || floorProj.x - rx > width) return;

        const ry = rx * 0.28;
        const alphaByte = Math.min(255, Math.round(alpha * 255))
            .toString(16)
            .padStart(2, "0");

        const grad = ctx.createRadialGradient(floorProj.x, floorProj.y, 2, floorProj.x, floorProj.y, rx);
        grad.addColorStop(0, `${hexColor}${alphaByte}`);
        grad.addColorStop(1, "rgba(0,0,0,0)");

        ctx.save();
        ctx.translate(floorProj.x, floorProj.y);
        ctx.scale(1, ry / Math.max(1, rx));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}
