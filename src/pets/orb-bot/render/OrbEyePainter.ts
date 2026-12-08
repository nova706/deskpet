import type { OrbNavigator3D } from "./OrbNavigator3D";
import type { OrbEyePose } from "./OrbPoseCatalog";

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
        navigator?: OrbNavigator3D,
    ): void {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
        ctx.clip();

        const effectiveTopLid = Math.max(pose.topLid, blinkAmount);
        const cosPitch = Math.cos(pitch);
        const sinPitch = Math.sin(pitch);
        const cosAxis = Math.cos(spinAxisAngle);
        const sinAxis = Math.sin(spinAxisAngle);

        for (const side of [-1, 1] as const) {
            const isLeft = side === -1;

            const baseTheta = side * this.eyeAzimuth;
            const baseX = Math.sin(baseTheta);
            const baseY = 0;

            const alignedX = baseX * cosAxis + baseY * sinAxis;
            const alignedY = -baseX * sinAxis + baseY * cosAxis;

            const localTheta = Math.asin(Math.max(-1, Math.min(1, alignedX))) + yaw + spinAngle;
            const cosTheta = Math.cos(localTheta);
            const sinTheta = Math.sin(localTheta);

            const projAlongSpin = sinTheta;
            const projPerpSpin = alignedY * cosPitch + sinPitch;

            const ux = projAlongSpin * cosAxis - projPerpSpin * sinAxis;
            const uy = projAlongSpin * sinAxis + projPerpSpin * cosAxis;
            const uz = cosTheta * cosPitch;

            // Delegate 3D rolling projection to OrbNavigator3D
            const projected = navigator ? navigator.project(ux, uy, uz) : { x: ux, y: uy, z: uz };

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
