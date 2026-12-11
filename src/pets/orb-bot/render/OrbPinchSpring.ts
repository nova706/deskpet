import type { EngineSnapshot } from "../../../core/contracts/EngineSnapshot";

export class OrbPinchSpring {
    private scale = 1;
    private velocity = 0;
    private angle = 0;

    update(dtSec: number, snapshot: EngineSnapshot): void {
        const target = snapshot.pinch.active && !snapshot.activeGame ? snapshot.pinch.ratio : 1;

        if (snapshot.pinch.active && !snapshot.activeGame) {
            if (Math.abs(this.scale - 1) < 0.03) {
                this.angle = snapshot.pinch.angle;
            } else {
                const angleDiff = Math.atan2(
                    Math.sin(snapshot.pinch.angle - this.angle),
                    Math.cos(snapshot.pinch.angle - this.angle),
                );
                this.angle += angleDiff * (1 - Math.exp(-dtSec * 18));
            }
        }

        const stiffness = snapshot.pinch.active ? 220 : 260;
        const damping = snapshot.pinch.active ? 26 : 11;
        const subSteps = Math.max(1, Math.ceil(dtSec / 0.016));
        const h = Math.min(dtSec, 0.05) / subSteps;

        for (let i = 0; i < subSteps; i++) {
            const accel = stiffness * (target - this.scale) - damping * this.velocity;
            this.velocity += accel * h;
            this.scale = Math.max(0.4, Math.min(1.8, this.scale + this.velocity * h));
        }

        if (!snapshot.pinch.active && Math.abs(this.scale - 1) < 0.001 && Math.abs(this.velocity) < 0.01) {
            this.scale = 1;
            this.velocity = 0;
        }
    }

    applyCanvasTransform(ctx: CanvasRenderingContext2D, nonGameScale: number): void {
        const effectiveScale = 1 + (this.scale - 1) * nonGameScale;
        if (Math.abs(effectiveScale - 1) <= 0.001) return;

        const sAlong = effectiveScale;
        const sPerp = 1 / Math.sqrt(effectiveScale);
        ctx.rotate(this.angle);
        ctx.scale(sAlong, sPerp);
        ctx.rotate(-this.angle);
    }
}
