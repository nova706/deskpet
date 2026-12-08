import { ActivityId, CoreActivity } from "../../../core/contracts/Activity";
import { DEFAULT_HABITAT_POIS, projectEnclosurePoint } from "../../../core/models/HabitatLayout";
import { OrbActivity } from "../activities/OrbActivityIds";

export interface GlassRipple {
    x: number;
    y: number;
    age: number;
    maxAge: number;
    isKnock: boolean;
}

export class HabitatEnclosurePainter {
    /** Toggle subtle 3D landmark markers inside the enclosure */
    public showLandmarks = false;

    private ripples: GlassRipple[] = [];
    private pulsePhase = 0;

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

    /** Drawn behind the orb to ground it in 3D space */
    drawBackdrop(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        orbScreenX: number,
        orbZ: number,
        depthScale: number,
        accentColor: string,
        activePoiId?: string,
        currentActivity: ActivityId = CoreActivity.NONE,
    ): void {
        // 1. Faint back-wall depth gradient
        const bg = ctx.createRadialGradient(
            width * 0.5,
            height * 0.45,
            20,
            width * 0.5,
            height * 0.5,
            height * 0.75,
        );
        bg.addColorStop(0, "#0b0e14");
        bg.addColorStop(1, "#050608");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // 2. Optional Points of Interest (POIs) inside the 3D enclosure
        if (this.showLandmarks) {
            this.drawLandmarks(ctx, width, height, activePoiId, currentActivity);
        }

        // 3. Grounding floor shadow scaled by depth (z=0 back -> z=1 front)
        const floorY = height - (28 + (1 - orbZ) * 46);
        const shadowRx = Math.min(width, height) * 0.24 * depthScale;
        const shadowRy = shadowRx * 0.22;
        const shadowAlpha = 0.16 + orbZ * 0.22;

        const shadow = ctx.createRadialGradient(
            orbScreenX,
            floorY,
            1,
            orbScreenX,
            floorY,
            shadowRx,
        );
        shadow.addColorStop(0, `rgba(0, 0, 0, ${shadowAlpha})`);
        shadow.addColorStop(0.6, `rgba(0, 0, 0, ${shadowAlpha * 0.45})`);
        shadow.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.save();
        ctx.translate(orbScreenX, floorY);
        ctx.scale(1, shadowRy / Math.max(1, shadowRx));
        ctx.fillStyle = shadow;
        ctx.beginPath();
        ctx.arc(0, 0, shadowRx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 4. Subtle back-wall ambient glow when orb is deep in the enclosure
        if (orbZ < 0.45) {
            const backGlow = ctx.createRadialGradient(
                orbScreenX,
                height * 0.45,
                10,
                orbScreenX,
                height * 0.45,
                140,
            );
            backGlow.addColorStop(0, accentColor + "10");
            backGlow.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = backGlow;
            ctx.fillRect(0, 0, width, height);
        }
    }

    private drawLandmarks(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        activePoiId?: string,
        currentActivity: ActivityId = CoreActivity.NONE,
    ): void {
        for (const poi of DEFAULT_HABITAT_POIS) {
            if (!poi.visibleLandmark) continue;

            const isFocused = poi.id === activePoiId;
            const proj = projectEnclosurePoint(poi.position, width, height);
            const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase + proj.x * 0.02);

            ctx.save();
            ctx.translate(proj.x, proj.y);

            if (poi.category === "SLEEP") {
                // Soft floor nest ring
                const rx = 26 * proj.depthScale;
                const ry = 8 * proj.depthScale;
                const alpha = isFocused ? 0.24 : 0.07;

                ctx.strokeStyle = `rgba(123, 104, 238, ${alpha})`;
                ctx.lineWidth = isFocused ? 1.5 : 1;
                ctx.beginPath();
                ctx.ellipse(0, 14 * proj.depthScale, rx, ry, 0, 0, Math.PI * 2);
                ctx.stroke();
            } else if (poi.category === "JAM") {
                // Concentric acoustic sound-wave rings
                const isJammingHere = isFocused && currentActivity === OrbActivity.JAMMING; const baseR = 11 * proj.depthScale;
                const alpha = isJammingHere ? 0.26 : 0.06;

                ctx.strokeStyle = `rgba(82, 247, 184, ${alpha})`;
                ctx.lineWidth = 1;
                for (let ring = 0; ring < 2; ring++) {
                    const expand = isJammingHere ? ((this.pulsePhase * 0.4 + ring * 0.5) % 1) * 14 : ring * 6;
                    ctx.beginPath();
                    ctx.arc(0, 0, baseR + expand * proj.depthScale, 0, Math.PI * 2);
                    ctx.stroke();
                }
            } else if (poi.category === "INVESTIGATE") {
                // Minimalist glowing diamond sensor node
                const r = (isFocused ? 6.5 : 4.2) * proj.depthScale;
                const alpha = isFocused ? 0.45 : 0.09 + pulse * 0.04;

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
            }

            ctx.restore();
        }
    }

    /** Drawn in front of the orb on the Z=1.0 glass plane */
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
