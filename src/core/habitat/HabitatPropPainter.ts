import { projectEnclosurePoint } from "./HabitatLayout";
import { ArcadeProp } from "../../props/ArcadeProp";
import { BedProp } from "../../props/BedProp";
import { ChargerProp } from "../../props/ChargerProp";
import type { AtmosphereLightSource, HabitatProp, PropRenderContext } from "../../pets/orb-bot/render/props/HabitatProp";
import { HoloTerminalProp } from "../../props/HoloTerminalProp";
import { SpeakersProp } from "../../props/SpeakersProp";
import { WindowProp } from "../../props/WindowProp";

export function createDefaultLoftProps(): HabitatProp[] {
    return [
        // Back wall (z = 0..0.08)
        new WindowProp("prop-window", "inv-window-view", -0.15, -0.05, 0.0),
        new BedProp("prop-bed", "sleep-nest-main", 1.92, 0.16, 0.04),
        new SpeakersProp("prop-speakers", "jam-speakers-front", 1.05, 1.0, 0.08),
        // Wrap-around Holo-Terminal ring
        new HoloTerminalProp("prop-holo-terminal", "inv-holo-terminal", -0.15, 1.0, 0.26),
        // Side walls (mid-depth)
        new ChargerProp("prop-charger", "sleep-charge-bay", -2.28, 1.0, 0.42),
        new ArcadeProp("prop-arcade", "inv-arcade-screen", 2.34, 1.0, 0.46),
    ];
}

export class HabitatPropPainter {
    private timeSec = 0;
    private readonly sortedProps: HabitatProp[];

    constructor(props: readonly HabitatProp[] = createDefaultLoftProps()) {
        // Static back-to-front painter sort so far props draw before nearer props
        this.sortedProps = [...props].sort((a, b) => a.z - b.z);
    }

    update(dtSec: number): void {
        this.timeSec += dtSec;
    }

    getByPoiId(poiId: string): HabitatProp | undefined {
        return this.sortedProps.find((p) => p.poiId === poiId);
    }

    /** Draws all habitat props behind the orb in fixed back-to-front order */
    drawBackdropProps(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext): void {
        for (const prop of this.sortedProps) {
            this.renderProp(ctx, prop, renderCtx, false);
        }
    }

    /** Draws only active interaction/docking overlays (e.g. front energy rings) on top of the orb */
    drawActiveOverlays(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext): void {
        for (const prop of this.sortedProps) {
            if (!prop.drawActiveOverlay) continue;
            const isFocused = renderCtx.activePoiId === prop.poiId;
            if (!isFocused && !(prop.id === "prop-charger" && renderCtx.isCharging)) continue;
            this.renderProp(ctx, prop, renderCtx, true);
        }
    }

    /** Collects active floor/wall bounce light sources from visible props */
    collectLightSources(renderCtx: PropRenderContext): AtmosphereLightSource[] {
        const lights: AtmosphereLightSource[] = [];
        for (const prop of this.sortedProps) {
            if (!prop.getLightSource) continue;
            const isFocused = renderCtx.activePoiId === prop.poiId;
            const source = prop.getLightSource(this.timeSec, isFocused, renderCtx);
            if (source) {
                lights.push(source);
            }
        }
        return lights;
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
            const scaledW = prop.bounds.w * proj.depthScale;
            const scaledH = prop.bounds.h * proj.depthScale;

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

        const isFocused = renderCtx.activePoiId === prop.poiId;

        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.scale(proj.depthScale, proj.depthScale);
        if (overlayOnly) {
            prop.drawActiveOverlay?.(ctx, this.timeSec, isFocused, renderCtx);
        } else {
            prop.draw(ctx, this.timeSec, isFocused, renderCtx);
        }
        ctx.restore();
    }
}
