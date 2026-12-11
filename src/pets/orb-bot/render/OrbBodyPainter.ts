import type { OrbNavigator3D } from "./OrbNavigator3D";

export interface OrbBodyRenderOptions {
    readonly radius: number;
    readonly yaw: number;
    readonly pitch: number;
    readonly roll: number;
    readonly spinAngle: number;
    readonly spinAxisAngle: number;
    readonly accentColor: string;
    readonly navigator: OrbNavigator3D;
}

interface Vec3 {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}

export class OrbBodyPainter {
    draw(ctx: CanvasRenderingContext2D, opts: OrbBodyRenderOptions): void {
        const { radius, yaw, pitch, roll, spinAngle, spinAxisAngle, accentColor, navigator } = opts;
        if (radius <= 1) return;

        ctx.save();
        ctx.rotate(roll);

        const keyX = -radius * 0.34;
        const keyY = -radius * 0.38;
        const bodyGrad = ctx.createRadialGradient(
            keyX,
            keyY,
            radius * 0.08,
            0,
            0,
            radius,
        );
        bodyGrad.addColorStop(0, "#3b4c6e");
        bodyGrad.addColorStop(0.32, "#202b42");
        bodyGrad.addColorStop(0.76, "#101726");
        bodyGrad.addColorStop(1, "#070b14");

        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius - 0.5, 0, Math.PI * 2);
        ctx.clip();

        const specGrad = ctx.createRadialGradient(
            -radius * 0.32,
            -radius * 0.42,
            1,
            -radius * 0.25,
            -radius * 0.35,
            radius * 0.52,
        );
        specGrad.addColorStop(0, "rgba(224, 242, 254, 0.28)");
        specGrad.addColorStop(0.55, "rgba(148, 210, 255, 0.07)");
        specGrad.addColorStop(1, "rgba(148, 210, 255, 0)");
        ctx.fillStyle = specGrad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        const bounceGrad = ctx.createRadialGradient(
            0,
            radius * 0.85,
            radius * 0.1,
            0,
            radius * 0.55,
            radius * 0.95,
        );
        bounceGrad.addColorStop(0, this.withAlpha(accentColor, 0.28));
        bounceGrad.addColorStop(0.6, this.withAlpha(accentColor, 0.07));
        bounceGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = bounceGrad;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        // 3D Equatorial Chassis Seam (now rolls with navigator.project)
        this.drawSurfaceArc(
            ctx,
            radius,
            yaw,
            pitch,
            spinAngle,
            spinAxisAngle,
            navigator,
            (t) => {
                const a = t * Math.PI * 2;
                return { x: Math.cos(a), y: 0, z: Math.sin(a) };
            },
            "rgba(6, 10, 19, 0.78)",
            1.7,
            "rgba(130, 168, 230, 0.18)",
        );

        // Recessed Glossy Face Visor Plate (now rolls around the sphere with the eyes)
        this.drawVisorPlate(ctx, radius, yaw, pitch, spinAngle, spinAxisAngle, navigator, accentColor);

        ctx.strokeStyle = this.withAlpha(accentColor, 0.38);
        ctx.lineWidth = Math.max(1.4, radius * 0.045);
        ctx.beginPath();
        ctx.arc(0, 0, radius - 1.2, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();

        ctx.strokeStyle = "#080d18";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
    }

    private drawVisorPlate(
        ctx: CanvasRenderingContext2D,
        radius: number,
        yaw: number,
        pitch: number,
        spinAngle: number,
        spinAxisAngle: number,
        navigator: OrbNavigator3D,
        accentColor: string,
    ): void {
        const steps = 40;
        const pts: Vec3[] = [];

        for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const ux = Math.cos(a) * 0.78;
            const uy = Math.sin(a) * 0.58;
            const uz = Math.sqrt(Math.max(0.04, 1 - ux * ux - uy * uy));
            pts.push(this.rotatePoint({ x: ux, y: uy, z: uz }, yaw, pitch, spinAngle, spinAxisAngle, navigator));
        }

        // Skip drawing if the visor has rolled entirely onto the back hemisphere
        const maxZ = Math.max(...pts.map((p) => p.z));
        if (maxZ < 0.02) return;

        ctx.save();
        ctx.beginPath();
        pts.forEach((p, idx) => {
            // Clamp points wrapping onto the back hemisphere to the sphere's silhouette edge
            let sx = p.x;
            let sy = p.y;
            if (p.z < 0) {
                const len = Math.hypot(sx, sy) || 1;
                sx /= len;
                sy /= len;
            }
            if (idx === 0) ctx.moveTo(sx * radius, sy * radius);
            else ctx.lineTo(sx * radius, sy * radius);
        });
        ctx.closePath();

        ctx.fillStyle = "#080d1a";
        ctx.fill();

        const visorSheen = ctx.createLinearGradient(0, -radius * 0.5, 0, radius * 0.5);
        visorSheen.addColorStop(0, "rgba(186, 230, 253, 0.08)");
        visorSheen.addColorStop(0.5, "rgba(10, 16, 30, 0.0)");
        visorSheen.addColorStop(1, this.withAlpha(accentColor, 0.09));
        ctx.fillStyle = visorSheen;
        ctx.fill();

        ctx.strokeStyle = "rgba(4, 7, 15, 0.9)";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.strokeStyle = this.withAlpha(accentColor, 0.28);
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();
    }

    private drawSurfaceArc(
        ctx: CanvasRenderingContext2D,
        radius: number,
        yaw: number,
        pitch: number,
        spinAngle: number,
        spinAxisAngle: number,
        navigator: OrbNavigator3D,
        curveFn: (t: number) => Vec3,
        grooveColor: string,
        lineWidth: number,
        highlightColor?: string,
    ): void {
        ctx.save();
        ctx.lineCap = "round";

        this.strokeProjectedPass(ctx, radius, yaw, pitch, spinAngle, spinAxisAngle, navigator, curveFn, 0, grooveColor, lineWidth);

        if (highlightColor) {
            this.strokeProjectedPass(
                ctx,
                radius,
                yaw,
                pitch,
                spinAngle,
                spinAxisAngle,
                navigator,
                curveFn,
                1.1,
                highlightColor,
                lineWidth * 0.65,
            );
        }

        ctx.restore();
    }

    private strokeProjectedPass(
        ctx: CanvasRenderingContext2D,
        radius: number,
        yaw: number,
        pitch: number,
        spinAngle: number,
        spinAxisAngle: number,
        navigator: OrbNavigator3D,
        curveFn: (t: number) => Vec3,
        offsetY: number,
        color: string,
        width: number,
    ): void {
        const steps = 48;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        let penDown = false;

        for (let i = 0; i <= steps; i++) {
            const raw = curveFn(i / steps);
            const p = this.rotatePoint(raw, yaw, pitch, spinAngle, spinAxisAngle, navigator);
            if (p.z >= -0.02) {
                const sx = p.x * radius;
                const sy = p.y * radius + offsetY;
                if (!penDown) {
                    ctx.moveTo(sx, sy);
                    penDown = true;
                } else {
                    ctx.lineTo(sx, sy);
                }
            } else {
                penDown = false;
            }
        }
        ctx.stroke();
    }

    private rotatePoint(
        v: Vec3,
        yaw: number,
        pitch: number,
        spinAngle: number,
        spinAxisAngle: number,
        navigator: OrbNavigator3D,
    ): Vec3 {
        const cosAxis = Math.cos(spinAxisAngle);
        const sinAxis = Math.sin(spinAxisAngle);
        const cosPitch = Math.cos(pitch);
        const sinPitch = Math.sin(pitch);

        // 1. Align point into the swipe-direction frame (identical to OrbEyePainter)
        const alignedX = v.x * cosAxis + v.y * sinAxis;
        const alignedY = -v.x * sinAxis + v.y * cosAxis;

        // 2. Apply yaw + swipe spinAngle around the aligned meridian, preserving original z-hemisphere
        const baseTheta = Math.atan2(alignedX, v.z);
        const localTheta = baseTheta + yaw + spinAngle;
        const ringScale = Math.hypot(alignedX, v.z);

        const projAlongSpin = Math.sin(localTheta) * ringScale;
        const tiltedZ = Math.cos(localTheta) * ringScale;

        // 3. Apply pitch tilt
        const projPerpSpin = alignedY * cosPitch + tiltedZ * sinPitch;
        const uz = tiltedZ * cosPitch - alignedY * sinPitch;

        // 4. Un-rotate from swipe-direction frame back to orb space
        const ux = projAlongSpin * cosAxis - projPerpSpin * sinAxis;
        const uy = projAlongSpin * sinAxis + projPerpSpin * cosAxis;

        // 5. Apply 3D rolling matrix used during the labyrinth mini-game
        return navigator.project(ux, uy, uz);
    }

    private withAlpha(hexOrRgb: string, alpha: number): string {
        if (hexOrRgb.startsWith("#") && (hexOrRgb.length === 7 || hexOrRgb.length === 4)) {
            let r = 56;
            let g = 189;
            let b = 248;
            if (hexOrRgb.length === 7) {
                r = parseInt(hexOrRgb.slice(1, 3), 16);
                g = parseInt(hexOrRgb.slice(3, 5), 16);
                b = parseInt(hexOrRgb.slice(5, 7), 16);
            } else {
                r = parseInt(hexOrRgb[1] + hexOrRgb[1], 16);
                g = parseInt(hexOrRgb[2] + hexOrRgb[2], 16);
                b = parseInt(hexOrRgb[3] + hexOrRgb[3], 16);
            }
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
        return hexOrRgb;
    }
}
