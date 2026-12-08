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

            // Eye rest position in 3D sphere coordinates before spin
            const baseTheta = side * this.eyeAzimuth;
            const baseX = Math.sin(baseTheta);
            const baseY = 0;

            // Rotate the eye's rest coordinates into the swipe's spin frame
            const alignedX = baseX * cosAxis + baseY * sinAxis;
            const alignedY = -baseX * sinAxis + baseY * cosAxis;

            // Apply 360° spherical rotation (yaw) along the aligned swipe axis
            const localTheta = Math.asin(Math.max(-1, Math.min(1, alignedX))) + yaw;
            const cosTheta = Math.cos(localTheta);
            const facing = cosTheta * cosPitch;

            // Backface cull when eye wraps behind the sphere
            if (facing <= 0.02) continue;

            const sinTheta = Math.sin(localTheta);
            const surfaceRadius = radius * 0.92;

            // Project along the spin axis, then rotate back to screen coordinates
            const projAlongSpin = sinTheta * surfaceRadius;
            const projPerpSpin = (alignedY * cosPitch + sinPitch) * surfaceRadius;

            const x = projAlongSpin * cosAxis - projPerpSpin * sinAxis;
            const y = projAlongSpin * sinAxis + projPerpSpin * cosAxis;

            // Foreshorten specifically along the swipe axis while keeping the eye upright
            const squashAlongSpin = Math.max(0.08, Math.abs(cosTheta));
            const depthScale = 0.84 + 0.16 * facing;

            const sizeRatio = radius / 147;
            const w = (isLeft ? pose.leftWidth : pose.rightWidth) * sizeRatio;
            const h = (isLeft ? pose.leftHeight : pose.rightHeight) * sizeRatio;
            const lidAngle = isLeft ? pose.leftLidAngle : pose.rightLidAngle;
            const signedAngle = isLeft ? lidAngle : -lidAngle;

            ctx.save();
            ctx.translate(x, y);

            // Apply directional foreshortening aligned with the swipe angle, without tilting the eye's upright frame
            ctx.rotate(spinAxisAngle);
            ctx.scale(squashAlongSpin, depthScale);
            ctx.rotate(-spinAxisAngle);

            // Clip opening between angled top eyelid and bottom eyelid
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

            // Glowing eye pill
            ctx.shadowColor = pose.color;
            ctx.shadowBlur = 14 * facing;
            ctx.fillStyle = pose.color;
            ctx.beginPath();
            ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.48);
            ctx.fill();

            // Specular highlight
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
