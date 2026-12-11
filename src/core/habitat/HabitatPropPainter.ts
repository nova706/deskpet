import { ChargerProp } from "../../props/ChargerProp";
import type {
    AtmosphereLightSource,
    HabitatProp,
    PropRenderContext,
} from "../contracts/HabitatProp";
import { projectEnclosurePoint } from "./HabitatLayout";

export class HabitatPropPainter {
    private timeSec = 0;
    private readonly sortedProps: HabitatProp[];

    constructor(props: readonly HabitatProp[] = []) {
        // Static back-to-front painter sort so far props draw before nearer props
        this.sortedProps = [...props].sort((a, b) => a.z - b.z);
    }

    update(dtSec: number): void {
        this.timeSec += dtSec;
    }

    /** Collects active floor/wall bounce light sources from visible props */
    collectLightSources(renderCtx: PropRenderContext): AtmosphereLightSource[] {
        const lights: AtmosphereLightSource[] = [];
        for (const prop of this.sortedProps) {
            if (!prop.getLightSource) continue;
            const isFocused = renderCtx.activeProp === prop;
            const source = prop.getLightSource(this.timeSec, isFocused, renderCtx);
            if (source) {
                lights.push(source);
            }
        }
        return lights;
    }

    drawBackdropProps(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext): void {
        for (const prop of this.sortedProps) {
            this.renderProp(ctx, prop, renderCtx, false);
        }
    }

    drawActiveOverlays(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext): void {
        for (const prop of this.sortedProps) {
            if (!prop.drawActiveOverlay) continue;
            const isFocused = renderCtx.activeProp === prop;
            if (!isFocused && !(prop instanceof ChargerProp && renderCtx.isCharging)) continue;
            this.renderProp(ctx, prop, renderCtx, true);
        }
    }

    /**
     * Checks if a normalized screen tap [-1..1] hits any prop's actual visual silhouette.
     * Iterates front-to-back (highest Z first) so foreground props take priority over the wide back window.
     */
    hitTest(
        normX: number,
        normY: number,
        width: number,
        height: number,
        cameraX: number,
        paddingPx = 10,
    ): HabitatProp | null {
        const tapPxX = (normX * 0.5 + 0.5) * width;
        const tapPxY = (normY * 0.5 + 0.5) * height;

        for (let i = this.sortedProps.length - 1; i >= 0; i--) {
            const prop = this.sortedProps.at(i);
            if (!prop) continue;

            const proj = projectEnclosurePoint(
                { x: prop.x, y: prop.y, z: prop.z },
                width,
                height,
                cameraX,
            );
            const effectiveScale = proj.depthScale * (prop.scale ?? 1);
            const scaledW = prop.bounds.w * effectiveScale;
            const scaledH = prop.bounds.h * effectiveScale;

            const left = proj.x - scaledW * prop.bounds.anchorX - paddingPx;
            const right = left + scaledW + paddingPx * 2;
            const top = proj.y - scaledH * prop.bounds.anchorY - paddingPx;
            const bottom = top + scaledH + paddingPx * 2;

            if (tapPxX >= left && tapPxX <= right && tapPxY >= top && tapPxY <= bottom) {
                prop.onTap?.();
                return prop;
            }
        }

        return null;
    }

    private renderProp(
        ctx: CanvasRenderingContext2D,
        prop: HabitatProp,
        renderCtx: PropRenderContext,
        overlayOnly: boolean,
    ): void {
        const proj = projectEnclosurePoint(
            { x: prop.x, y: prop.y, z: prop.z },
            renderCtx.width,
            renderCtx.height,
            renderCtx.cameraX,
        );
        if (proj.x < -380 || proj.x > renderCtx.width + 380) return;

        const isFocused = renderCtx.activeProp === prop;
        const effectiveScale = proj.depthScale * (prop.scale ?? 1);

        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.scale(effectiveScale, effectiveScale);
        if (overlayOnly) {
            prop.drawActiveOverlay?.(ctx, this.timeSec, isFocused, renderCtx);
        } else {
            prop.draw(ctx, this.timeSec, isFocused, renderCtx);
        }
        ctx.restore();
    }
}
