import { CoreActivity, type ActivityId } from "../contracts/Activity";
import { CYBER_LOFT_THEME, type HabitatThemePalette } from "../contracts/HabitatTheme";
import { HabitatLayout, projectEnclosurePoint, ROOM_HALF_WIDTH } from "./HabitatLayout";

export interface GlassRipple {
    x: number;
    y: number;
    age: number;
    maxAge: number;
    isKnock: boolean;
}

export class HabitatEnclosurePainter {
    /** Toggle subtle 3D landmark markers inside the enclosure */
    public showLandmarks = true;

    private ripples: GlassRipple[] = [];
    private pulsePhase = 0;

    constructor(
        private readonly layout: HabitatLayout,
        private readonly theme: HabitatThemePalette = CYBER_LOFT_THEME,
    ) { }

    spawnTapRipple(screenX: number, screenY: number, isKnock = false): void {
        this.ripples.push({
            x: screenX,
            y: screenY,
            age: 0,
            maxAge: isKnock ? 0.85 : 0.45,
            isKnock,
        });
    }

    update(dtSec: number): void {
        this.pulsePhase += dtSec * 2.2;
        for (let i = this.ripples.length - 1; i >= 0; i--) {
            this.ripples[i].age += dtSec;
            if (this.ripples[i].age >= this.ripples[i].maxAge) {
                this.ripples.splice(i, 1);
            }
        }
    }

    /** Drawn behind the orb to ground it in 3D fourth-wall stage space */
    drawBackdrop(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        orbScreenX: number,
        orbScreenY: number,
        orbRadius: number,
        orbZ: number,
        depthScale: number,
        accentColor: string,
        activePoiId?: string,
        _currentActivity: ActivityId = CoreActivity.NONE,
    ): void {
        this.drawFourthWallRoom(ctx, width, height, cameraX);

        // Grounding floor shadow directly below the orb at its exact Z floor plane
        const floorPoint = projectEnclosurePoint({ x: 0, y: 1.0, z: orbZ }, width, height, cameraX);
        const floorY = floorPoint.y;
        const heightAboveFloor = Math.max(0, floorY - (orbScreenY + orbRadius));
        const heightFactor = Math.max(0.25, 1 - heightAboveFloor / (height * 0.65));

        const shadowRx = orbRadius * 1.15 * heightFactor;
        const shadowRy = shadowRx * 0.24;
        const shadowAlpha = (0.22 + orbZ * 0.24) * heightFactor;

        const shadow = ctx.createRadialGradient(
            orbScreenX,
            floorY,
            1,
            orbScreenX,
            floorY,
            Math.max(4, shadowRx),
        );
        shadow.addColorStop(0, `rgba(0, 0, 0, ${shadowAlpha})`);
        shadow.addColorStop(0.6, `rgba(0, 0, 0, ${shadowAlpha * 0.45})`);
        shadow.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.save();
        ctx.translate(orbScreenX, floorY);
        ctx.scale(1, shadowRy / Math.max(1, shadowRx));
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(4, shadowRx), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Subtle back-wall ambient glow when orb is deep in the room
        if (orbZ < 0.45) {
            const backGlow = ctx.createRadialGradient(
                orbScreenX,
                orbScreenY,
                8,
                orbScreenX,
                orbScreenY,
                110 * depthScale + 40,
            );
            backGlow.addColorStop(0, accentColor + "14");
            backGlow.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = backGlow;
            ctx.fillRect(0, 0, width, height);
        }

        if (this.showLandmarks) {
            this.drawLandmarks(ctx, width, height, cameraX, activePoiId);
        }
    }

    private drawFourthWallRoom(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
    ): void {
        const hw = ROOM_HALF_WIDTH;
        const t = this.theme;

        const bTL = projectEnclosurePoint({ x: -hw, y: -1, z: 0 }, width, height, cameraX);
        const bTR = projectEnclosurePoint({ x: hw, y: -1, z: 0 }, width, height, cameraX);
        const bBR = projectEnclosurePoint({ x: hw, y: 1, z: 0 }, width, height, cameraX);
        const bBL = projectEnclosurePoint({ x: -hw, y: 1, z: 0 }, width, height, cameraX);

        const fTL = projectEnclosurePoint({ x: -hw, y: -1, z: 1 }, width, height, cameraX);
        const fTR = projectEnclosurePoint({ x: hw, y: -1, z: 1 }, width, height, cameraX);
        const fBR = projectEnclosurePoint({ x: hw, y: 1, z: 1 }, width, height, cameraX);
        const fBL = projectEnclosurePoint({ x: -hw, y: 1, z: 1 }, width, height, cameraX);

        // 1. Ceiling plane
        const ceilGrad = ctx.createLinearGradient(0, fTL.y, 0, bTL.y);
        ceilGrad.addColorStop(0, t.ceilingTop);
        ceilGrad.addColorStop(1, t.ceilingBottom);
        ctx.fillStyle = ceilGrad;
        ctx.beginPath();
        ctx.moveTo(fTL.x, fTL.y);
        ctx.lineTo(fTR.x, fTR.y);
        ctx.lineTo(bTR.x, bTR.y);
        ctx.lineTo(bTL.x, bTL.y);
        ctx.closePath();
        ctx.fill();

        // Ceiling structural cross-beams
        ctx.save();
        ctx.strokeStyle = "rgba(38, 53, 82, 0.45)";
        ctx.lineWidth = 1.5;
        for (const bz of [0.33, 0.66]) {
            const cL = projectEnclosurePoint({ x: -hw, y: -1, z: bz }, width, height, cameraX);
            const cR = projectEnclosurePoint({ x: hw, y: -1, z: bz }, width, height, cameraX);
            ctx.beginPath();
            ctx.moveTo(Math.max(0, cL.x), cL.y);
            ctx.lineTo(Math.min(width, cR.x), cR.y);
            ctx.stroke();
        }
        ctx.restore();

        // 2. Floor plane
        const floorGrad = ctx.createLinearGradient(0, bBL.y, 0, fBL.y);
        floorGrad.addColorStop(0, t.floorTop);
        floorGrad.addColorStop(1, t.floorBottom);
        ctx.fillStyle = floorGrad;
        ctx.beginPath();
        ctx.moveTo(bBL.x, bBL.y);
        ctx.lineTo(bBR.x, bBR.y);
        ctx.lineTo(fBR.x, fBR.y);
        ctx.lineTo(fBL.x, fBL.y);
        ctx.closePath();
        ctx.fill();

        // 3. Left & Right converging end-walls with perspective panel ribs
        ctx.fillStyle = t.sideWallFill;
        if (bTL.x > 0) {
            ctx.beginPath();
            ctx.moveTo(fTL.x, fTL.y);
            ctx.lineTo(bTL.x, bTL.y);
            ctx.lineTo(bBL.x, bBL.y);
            ctx.lineTo(fBL.x, fBL.y);
            ctx.closePath();
            ctx.fill();

            ctx.save();
            ctx.strokeStyle = t.wallRibStroke;
            ctx.lineWidth = 1;
            for (const sz of [0.25, 0.5, 0.75]) {
                const pTop = projectEnclosurePoint({ x: -hw, y: -1, z: sz }, width, height, cameraX);
                const pBot = projectEnclosurePoint({ x: -hw, y: 1, z: sz }, width, height, cameraX);
                ctx.beginPath();
                ctx.moveTo(pTop.x, pTop.y);
                ctx.lineTo(pBot.x, pBot.y);
                ctx.stroke();
            }
            ctx.restore();
        }
        if (bTR.x < width) {
            ctx.beginPath();
            ctx.moveTo(fTR.x, fTR.y);
            ctx.lineTo(bTR.x, bTR.y);
            ctx.lineTo(bBR.x, bBR.y);
            ctx.lineTo(fBR.x, fBR.y);
            ctx.closePath();
            ctx.fill();

            ctx.save();
            ctx.strokeStyle = t.wallRibStroke;
            ctx.lineWidth = 1;
            for (const sz of [0.25, 0.5, 0.75]) {
                const pTop = projectEnclosurePoint({ x: hw, y: -1, z: sz }, width, height, cameraX);
                const pBot = projectEnclosurePoint({ x: hw, y: 1, z: sz }, width, height, cameraX);
                ctx.beginPath();
                ctx.moveTo(pTop.x, pTop.y);
                ctx.lineTo(pBot.x, pBot.y);
                ctx.stroke();
            }
            ctx.restore();
        }

        // 4. Back Wall (z = 0)
        const backGrad = ctx.createLinearGradient(0, bTL.y, 0, bBL.y);
        backGrad.addColorStop(0, t.backWallTop);
        backGrad.addColorStop(1, t.backWallBottom);
        ctx.fillStyle = backGrad;
        ctx.fillRect(bTL.x, bTL.y, bTR.x - bTL.x, bBL.y - bTL.y);

        // Vertical ribs + horizontal architectural wainscot band on back wall
        ctx.save();
        ctx.strokeStyle = t.wallRibStroke;
        ctx.lineWidth = 1.5;
        const wallRibStep = 0.625;
        for (let wx = -hw + wallRibStep; wx < hw - 0.05; wx += wallRibStep) {
            const topP = projectEnclosurePoint({ x: wx, y: -1, z: 0 }, width, height, cameraX);
            if (topP.x < -10 || topP.x > width + 10) continue;
            ctx.beginPath();
            ctx.moveTo(topP.x, bTL.y);
            ctx.lineTo(topP.x, bBL.y);
            ctx.stroke();
        }

        // Horizontal mid-wall & lower wainscot trim lines
        for (const wy of [0.38, 0.72]) {
            const seamY = projectEnclosurePoint({ x: 0, y: wy, z: 0 }, width, height, cameraX).y;
            ctx.beginPath();
            ctx.moveTo(Math.max(0, bTL.x), seamY);
            ctx.lineTo(Math.min(width, bTR.x), seamY);
            ctx.stroke();
        }
        ctx.restore();

        // 5. Perspective Floor Grid + Recessed Center Loft Mat
        ctx.save();
        ctx.strokeStyle = t.floorGridStroke;
        ctx.lineWidth = 1;

        const gridStep = 0.5;
        for (let gx = -hw + gridStep; gx < hw - 0.05; gx += gridStep) {
            const pBack = projectEnclosurePoint({ x: gx, y: 1, z: 0 }, width, height, cameraX);
            const pFront = projectEnclosurePoint({ x: gx, y: 1, z: 1 }, width, height, cameraX);
            if (Math.max(pBack.x, pFront.x) < -20 || Math.min(pBack.x, pFront.x) > width + 20) continue;
            ctx.beginPath();
            ctx.moveTo(pBack.x, pBack.y);
            ctx.lineTo(pFront.x, pFront.y);
            ctx.stroke();
        }

        const rows = 4;
        for (let j = 1; j < rows; j++) {
            const nz = j / rows;
            const pLeft = projectEnclosurePoint({ x: -hw, y: 1, z: nz }, width, height, cameraX);
            const pRight = projectEnclosurePoint({ x: hw, y: 1, z: nz }, width, height, cameraX);
            ctx.beginPath();
            ctx.moveTo(Math.max(0, pLeft.x), pLeft.y);
            ctx.lineTo(Math.min(width, pRight.x), pRight.y);
            ctx.stroke();
        }

        // Center cyber-loft deck mat
        const matBL = projectEnclosurePoint({ x: -1.15, y: 1, z: 0.16 }, width, height, cameraX);
        const matBR = projectEnclosurePoint({ x: 1.15, y: 1, z: 0.16 }, width, height, cameraX);
        const matFR = projectEnclosurePoint({ x: 1.15, y: 1, z: 0.82 }, width, height, cameraX);
        const matFL = projectEnclosurePoint({ x: -1.15, y: 1, z: 0.82 }, width, height, cameraX);

        ctx.fillStyle = "rgba(10, 15, 26, 0.48)";
        ctx.beginPath();
        ctx.moveTo(matBL.x, matBL.y);
        ctx.lineTo(matBR.x, matBR.y);
        ctx.lineTo(matFR.x, matFR.y);
        ctx.lineTo(matFL.x, matFL.y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // 6. Wall-to-Floor & Ceiling-to-Wall Ambient Occlusion (grounds the room corners)
        const floorAo = ctx.createLinearGradient(0, bBL.y, 0, bBL.y + (fBL.y - bBL.y) * 0.28);
        floorAo.addColorStop(0, "rgba(4, 7, 14, 0.68)");
        floorAo.addColorStop(1, "rgba(4, 7, 14, 0)");
        ctx.fillStyle = floorAo;
        ctx.beginPath();
        ctx.moveTo(bBL.x, bBL.y);
        ctx.lineTo(bBR.x, bBR.y);
        ctx.lineTo(fBR.x, fBR.y);
        ctx.lineTo(fBL.x, fBL.y);
        ctx.closePath();
        ctx.fill();

        const ceilAo = ctx.createLinearGradient(0, bTL.y, 0, bTL.y - (bTL.y - fTL.y) * 0.25);
        ceilAo.addColorStop(0, "rgba(4, 7, 14, 0.55)");
        ceilAo.addColorStop(1, "rgba(4, 7, 14, 0)");
        ctx.fillStyle = ceilAo;
        ctx.beginPath();
        ctx.moveTo(fTL.x, fTL.y);
        ctx.lineTo(fTR.x, fTR.y);
        ctx.lineTo(bTR.x, bTR.y);
        ctx.lineTo(bTL.x, bTL.y);
        ctx.closePath();
        ctx.fill();

        // 7. Architectural Seam Lines & Trim
        ctx.save();
        ctx.strokeStyle = t.seamStroke;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(bTL.x, bTL.y, bTR.x - bTL.x, bBL.y - bTL.y);

        ctx.beginPath();
        ctx.moveTo(fTL.x, fTL.y);
        ctx.lineTo(bTL.x, bTL.y);
        ctx.moveTo(fTR.x, fTR.y);
        ctx.lineTo(bTR.x, bTR.y);
        ctx.moveTo(fBL.x, fBL.y);
        ctx.lineTo(bBL.x, bBL.y);
        ctx.moveTo(fBR.x, fBR.y);
        ctx.lineTo(bBR.x, bBR.y);
        ctx.stroke();

        const baseY = bBL.y - (bBL.y - bTL.y) * 0.06;
        ctx.strokeStyle = t.baseboardStroke;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(Math.max(0, bBL.x), baseY);
        ctx.lineTo(Math.min(width, bBR.x), baseY);
        ctx.stroke();

        ctx.strokeStyle = t.bezelStroke;
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, width - 2, height - 2);
        ctx.restore();
    }

    private drawLandmarks(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        cameraX: number,
        activeKey?: string,
    ): void {
        const props = this.layout.getProps();
        for (const prop of props) {
            const key = this.layout.getKeyForProp(prop);
            const proj = projectEnclosurePoint({ x: prop.x, y: prop.y, z: prop.z }, width, height, cameraX);
            if (proj.x < -40 || proj.x > width + 40) continue;

            const isFocused = key !== undefined && key === activeKey;
            const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase + proj.x * 0.02);

            ctx.save();
            ctx.translate(proj.x, proj.y);

            const r = (isFocused ? 6.5 : 4.2) * proj.depthScale;
            const alpha = isFocused ? 0.55 : 0.16 + pulse * 0.06;

            ctx.strokeStyle = `rgba(104, 232, 255, ${alpha})`;
            ctx.fillStyle = `rgba(104, 232, 255, ${alpha * 0.35})`;
            ctx.lineWidth = isFocused ? 1.4 : 1;

            ctx.beginPath();
            ctx.moveTo(0, -r);
            ctx.lineTo(r, 0);
            ctx.lineTo(0, r);
            ctx.lineTo(-r, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
    }

    drawForegroundGlass(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        orbScreenX: number,
        orbScreenY: number,
        orbZ: number,
        accentColor: string,
    ): void {
        if (orbZ > 0.72) {
            const proximity = (orbZ - 0.72) / 0.28;
            const bloomRadius = 110 + proximity * 70;
            const bloom = ctx.createRadialGradient(
                orbScreenX,
                orbScreenY,
                10,
                orbScreenX,
                orbScreenY,
                bloomRadius,
            );

            const alphaHex = Math.round(proximity * 26)
                .toString(16)
                .padStart(2, "0");
            bloom.addColorStop(0, accentColor + alphaHex);
            bloom.addColorStop(1, "rgba(0,0,0,0)");

            ctx.fillStyle = bloom;
            ctx.fillRect(0, 0, width, height);
        }

        for (const r of this.ripples) {
            const p = r.age / r.maxAge;
            const rings = r.isKnock ? [0, 0.22, 0.44] : [0];

            for (const delay of rings) {
                const localP = (p - delay) / (1 - delay);

                if (localP <= 0 || localP >= 1) continue;

                const radius = (r.isKnock ? 48 : 28) * Math.sin(localP * (Math.PI / 2));
                const alpha = (1 - localP) * (r.isKnock ? 0.45 : 0.25);

                ctx.save();
                ctx.strokeStyle = `rgba(180, 235, 255, ${alpha})`;
                ctx.lineWidth = r.isKnock ? 1.75 : 1.25;
                ctx.beginPath();
                ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }
}
