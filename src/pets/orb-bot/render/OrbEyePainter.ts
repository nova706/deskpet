import type { OrbEyePose } from "./OrbPoseCatalog";

export class OrbEyePainter {
    private readonly eyeAzimuth = 0.4;
    private eyeCanvas: HTMLCanvasElement | null = null;
    private eyeCtx: CanvasRenderingContext2D | null = null;

    draw(
        ctx: CanvasRenderingContext2D,
        radius: number,
        pose: OrbEyePose,
        yaw: number,
        pitch: number,
        spinAxisAngle: number,
        blinkAmount: number,
        spinAngle = 0,
    ): void {
        const baseTransform = ctx.getTransform();
        const renderScale =
            (Math.hypot(baseTransform.a, baseTransform.b) +
                Math.hypot(baseTransform.c, baseTransform.d)) /
                2 || 1;

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius - 2, 0, Math.PI * 2);
        ctx.clip();

        const effectiveTopLid = Math.max(pose.topLid, blinkAmount);
        const cosYaw = Math.cos(yaw);
        const sinYaw = Math.sin(yaw);
        const cosPitch = Math.cos(pitch);
        const sinPitch = Math.sin(pitch);

        const hasSpin = spinAngle !== 0;
        const cosAxis = Math.cos(spinAxisAngle);
        const sinAxis = Math.sin(spinAxisAngle);
        const cosSpin = Math.cos(spinAngle);
        const sinSpin = Math.sin(spinAngle);

        for (const side of [-1, 1] as const) {
            const isLeft = side === -1;

            // Eye rest position in 3D sphere coordinates before gaze & spin
            const baseTheta = side * this.eyeAzimuth;
            const x0 = Math.sin(baseTheta);
            const z0 = Math.cos(baseTheta);

            // 1. Apply screen-space yaw (around Y) and pitch (around X)
            const x1 = x0 * cosYaw + z0 * sinYaw;
            const z1 = -x0 * sinYaw + z0 * cosYaw;

            const x2 = x1;
            const y2 = z1 * sinPitch;
            const z2 = z1 * cosPitch;

            // 2. Apply 360° swipe/celebration spin around spinAxisAngle (identity when spinAngle = 0 or 2π)
            let x3 = x2;
            let y3 = y2;
            let z3 = z2;
            if (hasSpin) {
                const along = x2 * cosAxis + y2 * sinAxis;
                const perp = -x2 * sinAxis + y2 * cosAxis;
                const alongSpin = along * cosSpin + z2 * sinSpin;
                z3 = -along * sinSpin + z2 * cosSpin;
                x3 = alongSpin * cosAxis - perp * sinAxis;
                y3 = alongSpin * sinAxis + perp * cosAxis;
            }

            const facing = z3;

            // Backface cull when eye wraps behind the sphere
            if (facing <= 0.02) continue;

            const surfaceRadius = radius * 0.92;
            const x = x3 * surfaceRadius;
            const y = y3 * surfaceRadius;

            // Foreshorten radially toward the sphere silhouette while keeping the eye upright
            const radialSquash = Math.max(0.08, facing);
            const depthScale = 0.84 + 0.16 * facing;
            const radialAngle = Math.hypot(x3, y3) > 1e-4 ? Math.atan2(y3, x3) : 0;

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

            const bufPxW = Math.max(1, Math.ceil((w + 4) * renderScale));
            const bufPxH = Math.max(1, Math.ceil((h + 4) * renderScale));
            const eyeBuf = this.ensureEyeBuffer(bufPxW, bufPxH);

            if (eyeBuf) {
                const { canvas: offscreen, ctx: offCtx } = eyeBuf;
                const bufLogicalW = bufPxW / renderScale;
                const bufLogicalH = bufPxH / renderScale;

                // Render the eyelid-masked eye into an offscreen buffer first so the glow
                // radiates outward from the clipped silhouette instead of being clipped by the lid.
                offCtx.setTransform(1, 0, 0, 1, 0, 0);
                offCtx.clearRect(0, 0, bufPxW, bufPxH);
                offCtx.save();
                offCtx.beginPath();
                offCtx.rect(0, 0, bufPxW, bufPxH);
                offCtx.clip();
                offCtx.translate(bufPxW / 2, bufPxH / 2);
                offCtx.scale(renderScale, renderScale);
                this.drawMaskedEye(offCtx, w, h, effectiveTopLid, pose.bottomLid, signedAngle, pose.color);
                offCtx.restore();

                ctx.shadowColor = pose.color;
                ctx.shadowBlur = 14 * facing * renderScale;
                ctx.drawImage(
                    offscreen,
                    0,
                    0,
                    bufPxW,
                    bufPxH,
                    -bufLogicalW / 2,
                    -bufLogicalH / 2,
                    bufLogicalW,
                    bufLogicalH,
                );
            } else {
                ctx.shadowColor = pose.color;
                ctx.shadowBlur = 14 * facing * renderScale;
                this.drawMaskedEye(ctx, w, h, effectiveTopLid, pose.bottomLid, signedAngle, pose.color);
            }

            ctx.restore();
        }

        ctx.restore();
    }

    private ensureEyeBuffer(
        minWidth: number,
        minHeight: number,
    ): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
        if (typeof document === "undefined") return null;

        if (!this.eyeCanvas) {
            this.eyeCanvas = document.createElement("canvas");
            this.eyeCtx = this.eyeCanvas.getContext("2d");
        }
        if (!this.eyeCtx) return null;

        if (this.eyeCanvas.width < minWidth || this.eyeCanvas.height < minHeight) {
            this.eyeCanvas.width = Math.max(this.eyeCanvas.width, minWidth);
            this.eyeCanvas.height = Math.max(this.eyeCanvas.height, minHeight);
        }

        return { canvas: this.eyeCanvas, ctx: this.eyeCtx };
    }

    private drawMaskedEye(
        ctx: CanvasRenderingContext2D,
        w: number,
        h: number,
        topLid: number,
        bottomLid: number,
        signedAngle: number,
        color: string,
    ): void {
        // Clip opening between angled top eyelid and bottom eyelid
        ctx.beginPath();
        const topCutY = -h / 2 + h * topLid;
        const bottomCutY = h / 2 - h * bottomLid;
        const halfSpan = w * 1.4;
        const dy = Math.tan(signedAngle) * halfSpan;

        ctx.moveTo(-halfSpan, topCutY - dy);
        ctx.lineTo(halfSpan, topCutY + dy);
        ctx.lineTo(halfSpan, bottomCutY);
        ctx.lineTo(-halfSpan, bottomCutY);
        ctx.closePath();
        ctx.clip();

        // Eye pill
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.48);
        ctx.fill();

        // Specular highlight
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(255, 255, 255, 0.32)";
        ctx.beginPath();
        ctx.roundRect(-w * 0.24, -h * 0.34, w * 0.22, h * 0.26, Math.min(w, h) * 0.11);
        ctx.fill();
    }
}
