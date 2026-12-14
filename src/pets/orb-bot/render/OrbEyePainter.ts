import type { OrbLocomotion } from "./OrbLocomotion";
import type { OrbEyePose } from "./OrbPoseCatalog";
import { projectOrbSpherePoint, type SphereRotationParams } from "./OrbSphereProjector";

export class OrbEyePainter {
    private readonly eyeAzimuth = 0.4;

    draw(
        ctx: CanvasRenderingContext2D,
        radius: number,
        pose: OrbEyePose,
        yaw: number,
        pitch: number,
        spinAxisAngle: number,
        blinkAmount: number,
        spinAngle = 0,
        navigator?: OrbLocomotion,
    ): void {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
        ctx.clip();

        const effectiveTopLid = Math.max(pose.topLid, blinkAmount);
        const rotParams: SphereRotationParams = { yaw, pitch, spinAngle, spinAxisAngle, navigator };

        for (const side of [-1, 1] as const) {
            const isLeft = side === -1;
            const baseTheta = side * this.eyeAzimuth;
            const unitPos = {
                x: Math.sin(baseTheta),
                y: 0,
                z: Math.cos(baseTheta),
            };

            const projected = projectOrbSpherePoint(unitPos, rotParams);

            // Backface cull when eye rotates behind the sphere
            if (projected.z <= 0.02) continue;

            const surfaceRadius = radius * 0.92;
            const x = projected.x * surfaceRadius;
            const y = projected.y * surfaceRadius;

            const radialAngle = Math.atan2(projected.y, projected.x);
            const radialSquash = Math.max(0.1, projected.z);
            const depthScale = 0.84 + 0.16 * projected.z;

            const sizeRatio = radius / 147;
            const w = (isLeft ? pose.leftWidth : pose.rightWidth) * sizeRatio;
            const h = (isLeft ? pose.leftHeight : pose.rightHeight) * sizeRatio;
            const lidAngle = isLeft ? pose.leftLidAngle : pose.rightLidAngle;
            const signedAngle = isLeft ? lidAngle : -lidAngle;

            ctx.save();
            ctx.translate(x, y);

            ctx.rotate(radialAngle);
            ctx.scale(radialSquash, depthScale);
            ctx.rotate(-radialAngle);

            ctx.beginPath();
            const topCutY = -h / 2 + h * effectiveTopLid;
            const bottomCutY = h / 2 - h * pose.bottomLid;
            const halfSpan = w * 1.4;
            const dy = Math.tan(signedAngle) * halfSpan;

            ctx.moveTo(-halfSpan, topCutY - dy);
            ctx.lineTo(halfSpan, topCutY + dy);
            ctx.lineTo(halfSpan, bottomCutY);
            ctx.lineTo(-halfSpan, bottomCutY);
            ctx.closePath();
            ctx.clip();

            ctx.shadowColor = pose.color;
            ctx.shadowBlur = 14 * projected.z;
            ctx.fillStyle = pose.color;
            ctx.beginPath();
            ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.48);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
            ctx.beginPath();
            ctx.roundRect(-w * 0.24, -h * 0.34, w * 0.22, h * 0.26, Math.min(w, h) * 0.11);
            ctx.fill();

            ctx.restore();
        }

        ctx.restore();
    }
}
