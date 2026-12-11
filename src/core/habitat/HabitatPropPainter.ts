import { ChargerProp } from "../../props/ChargerProp";
import { HoloTerminalProp } from "../../props/HoloTerminalProp";
import { CoreActivity } from "../contracts/Activity";
import type {
    AtmosphereLightSource,
    FloorLightShaft,
    HabitatProp,
    PropRenderContext,
} from "../contracts/HabitatProp";
import { isoToScreen } from "./IsoProjection";

export class HabitatPropPainter {
    private timeSec = 0;
    private readonly sortedProps: HabitatProp[];

    constructor(props: readonly HabitatProp[] = []) {
        this.sortedProps = [...props].sort((a, b) => a.getDepth() - b.getDepth());
    }

    update(dtSec: number): void {
        this.timeSec += dtSec;
    }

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

    collectFloorLightShafts(renderCtx: PropRenderContext): FloorLightShaft[] {
        const shafts: FloorLightShaft[] = [];
        for (const prop of this.sortedProps) {
            if (!prop.getFloorLightShafts) continue;
            const propShafts = prop.getFloorLightShafts(this.timeSec, renderCtx);
            if (propShafts) {
                shafts.push(...propShafts);
            }
        }
        return shafts;
    }

    /** Renders all props whose isometric depth is behind or equal to `petDepth` */
    drawBehindPet(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext, petDepth: number): void {
        for (const prop of this.sortedProps) {
            if (prop.getDepth() <= petDepth) {
                this.renderProp(ctx, prop, renderCtx, false);
            }
        }
    }

    /** Renders all props whose isometric depth is closer to the viewer than `petDepth` */
    drawInFrontOfPet(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext, petDepth: number): void {
        for (const prop of this.sortedProps) {
            if (prop.getDepth() > petDepth) {
                this.renderProp(ctx, prop, renderCtx, false);
            }
        }
    }

    /**
     * Renders foreground prop overlays ONLY once the pet has physically docked into the prop
     * (except always-foreground translucent HUD screens like HoloTerminalProp).
     */
    drawActiveOverlays(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext): void {
        const isDocked = Boolean(renderCtx.isPropDocked) && renderCtx.activity !== CoreActivity.INVESTIGATING;

        for (const prop of this.sortedProps) {
            if (!prop.drawActiveOverlay) continue;
            const isActivelyDocked = renderCtx.activeProp === prop && isDocked;
            const isActivelyCharging = prop instanceof ChargerProp && renderCtx.isCharging;
            const alwaysForeground = prop instanceof HoloTerminalProp;
            if (!isActivelyDocked && !isActivelyCharging && !alwaysForeground) continue;

            this.renderProp(ctx, prop, renderCtx, true);
        }
    }

    /**
     * Checks if a screen pixel coordinate hits any prop, testing front-to-back.
     */
    hitTest(screenX: number, screenY: number, renderCtx: PropRenderContext): HabitatProp | null {
        for (let i = this.sortedProps.length - 1; i >= 0; i--) {
            const prop = this.sortedProps[i];
            if (prop.hitTestScreen(screenX, screenY, renderCtx)) {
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
        const proj = isoToScreen(
            prop.getWorldPosition(),
            renderCtx.width,
            renderCtx.height,
            renderCtx.cameraX,
            renderCtx.cameraY,
            renderCtx.zoom,
        );
        if (proj.x < -380 || proj.x > renderCtx.width + 380) return;

        const isFocused = renderCtx.activeProp === prop;
        const effectiveScale = renderCtx.zoom * prop.scale;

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
