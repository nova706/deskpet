import type { Vec3 } from "../contracts/Grid3D";
import type {
    AtmosphereLightSource,
    FloorLightShaft,
    HabitatProp,
    PropRenderContext,
} from "../contracts/HabitatProp";
import { isoToScreen } from "./IsoProjection";

export class HabitatPropPainter {
    private timeSec = 0;
    private sortedProps: HabitatProp[] = [];
    private selectedProp?: HabitatProp;
    private readonly deselectPropAlpha: number = 0.38;

    constructor(props: readonly HabitatProp[] = []) {
        this.setProps(props);
    }

    setProps(props: readonly HabitatProp[]): void {
        this.sortedProps = [...props].sort((a, b) => a.getDepth() - b.getDepth());
    }

    update(dtSec: number): void {
        this.timeSec += dtSec;
    }

    syncProps(props: readonly HabitatProp[]): void {
        this.sortedProps.length = 0;
        this.sortedProps.push(...props);
        this.sortedProps.sort((a, b) => a.getDepth() - b.getDepth());
    }

    setSelectedProp(prop?: HabitatProp): void {
        this.selectedProp = prop;
    }

    collectLightSources(renderCtx: PropRenderContext): AtmosphereLightSource[] {
        const lights: AtmosphereLightSource[] = [];
        for (const prop of this.sortedProps) {
            if (!prop.getLightSource) continue;
            const isFocused = renderCtx.activeProp === prop;
            const source = prop.getLightSource(this.timeSec, isFocused, renderCtx);
            if (source) lights.push(source);
        }
        return lights;
    }

    collectFloorLightShafts(renderCtx: PropRenderContext): FloorLightShaft[] {
        const shafts: FloorLightShaft[] = [];
        for (const prop of this.sortedProps) {
            if (!prop.getFloorLightShafts) continue;
            const propShafts = prop.getFloorLightShafts(this.timeSec, renderCtx);
            if (propShafts) shafts.push(...propShafts);
        }
        return shafts;
    }

    drawBehindPet(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext, _petDepth: number): void {
        const petPos = this.getPetPos(renderCtx);
        for (const prop of this.sortedProps) {
            if (!this.isPropInFrontOfPet(prop, petPos)) {
                this.renderProp(ctx, prop, renderCtx, false);
            }
        }
    }

    drawInFrontOfPet(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext, _petDepth: number): void {
        const petPos = this.getPetPos(renderCtx);
        for (const prop of this.sortedProps) {
            if (this.isPropInFrontOfPet(prop, petPos)) {
                this.renderProp(ctx, prop, renderCtx, false);
            }
        }
    }

    drawActiveOverlays(ctx: CanvasRenderingContext2D, renderCtx: PropRenderContext): void {
        for (const prop of this.sortedProps) {
            if (!prop.drawActiveOverlay) continue;
            this.renderProp(ctx, prop, renderCtx, true);
        }
    }

    hitTest(screenX: number, screenY: number, renderCtx: PropRenderContext, triggerTap = true): HabitatProp | null {
        for (let i = this.sortedProps.length - 1; i >= 0; i--) {
            const prop = this.sortedProps[i];
            if (prop.hitTestScreen(screenX, screenY, renderCtx)) {
                if (triggerTap) prop.onTap?.();
                return prop;
            }
        }
        return null;
    }

    private getPetPos(renderCtx: PropRenderContext): Vec3 {
        const hab = renderCtx.snapshot?.habitat;
        return hab ? { x: hab.gx, y: hab.gy, z: hab.gz } : { x: 6, y: 6, z: 1 };
    }

    private isPropInFrontOfPet(prop: HabitatProp, pet: Vec3): boolean {
        if (!prop.solid || prop.dockInside || prop.mount === "WALL_LEFT" || prop.mount === "WALL_RIGHT") {
            return false;
        }
        const r = 0.5;
        const sz = prop.getEffectiveSize();
        const minX = prop.position.x;
        const minY = prop.position.y;
        const maxX = minX + sz.x;
        const maxY = minY + sz.y;

        if (pet.x - r >= maxX || pet.y - r >= maxY) return false;
        if (pet.x + r <= minX || pet.y + r <= minY) return true;
        return pet.x + pet.y < (minX + maxX + minY + maxY) * 0.5;
    }

    private renderProp(
        ctx: CanvasRenderingContext2D,
        prop: HabitatProp,
        renderCtx: PropRenderContext,
        overlayOnly: boolean,
    ): void {
        const proj = isoToScreen(
            prop.getWorldCenter(),
            renderCtx.width,
            renderCtx.height,
            renderCtx.cameraX,
            renderCtx.cameraY,
            renderCtx.zoom,
        );
        if (proj.x < -380 || proj.x > renderCtx.width + 380) return;

        const isFocused = renderCtx.activeProp === prop;
        const mirrorX = prop.flipped ? -1 : 1;

        ctx.save();
        if (this.selectedProp && this.selectedProp !== prop) {
            ctx.globalAlpha = this.deselectPropAlpha;
        }
        ctx.translate(proj.x, proj.y);
        ctx.scale(renderCtx.zoom * mirrorX, renderCtx.zoom);
        if (overlayOnly) {
            prop.drawActiveOverlay?.(ctx, this.timeSec, isFocused, renderCtx);
        } else {
            prop.draw(ctx, this.timeSec, isFocused, renderCtx);
        }
        ctx.restore();
    }
}
