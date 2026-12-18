import type { PropMount, Vec3 } from "../contracts/Grid3D";
import type { HabitatProp, PropRenderContext } from "../contracts/HabitatProp";
import { computeIsoDepth, ISO_STAGE, isoToScreen } from "./IsoProjection";

export abstract class BaseHabitatProp<TMotion = unknown>
    implements HabitatProp<TMotion, CanvasRenderingContext2D>
{
    readonly propId: string = this.constructor.name;
    position: Vec3;
    flipped: boolean;
    abstract readonly size: Vec3;
    readonly mount: PropMount = "FLOOR";
    readonly solid: boolean = true;
    readonly frontDir: { readonly dx: number; readonly dy: number } = { dx: 1, dy: 0 };
    readonly dockInside: boolean = false;
    readonly entryDir?: { readonly dx: number; readonly dy: number };
    readonly useYaw?: number;

    constructor(position: Vec3, flipped = false) {
        this.position = position;
        this.flipped = flipped;
    }

    setGridOrigin(origin: Vec3): void {
        this.position = origin;
    }

    setFlipped(flipped: boolean): void {
        this.flipped = flipped;
    }

    getEffectiveSize(): Vec3 {
        return this.flipped ? { x: this.size.y, y: this.size.x, z: this.size.z } : this.size;
    }

    getEffectiveFrontDir(): { readonly dx: number; readonly dy: number } {
        return this.flipped
            ? { dx: this.frontDir.dy, dy: this.frontDir.dx }
            : this.frontDir;
    }

    getLookTarget(): Vec3 {
        const center = this.getWorldCenter();
        const sz = this.getEffectiveSize();
        return {
            x: center.x,
            y: center.y,
            z: this.position.z + sz.z * 0.65,
        };
    }

    getWorldCenter(): Vec3 {
        const sz = this.getEffectiveSize();
        return {
            x: this.position.x + sz.x * 0.5,
            y: this.position.y + sz.y * 0.5,
            z: this.position.z,
        };
    }

    getDepth(): number {
        const base = computeIsoDepth(this.getWorldCenter()) - 0.5;
        if (this.mount === "WALL_LEFT" || this.mount === "WALL_RIGHT") {
            return base - 50;
        }
        return base;
    }

    hitTestScreen(screenX: number, screenY: number, renderCtx: PropRenderContext): boolean {
        const { width, height, cameraX, cameraY, zoom } = renderCtx;
        const sz = this.getEffectiveSize();

        // Exact sheared quad hit-test for flat wall-mounted props (Window, NeonBar, DiagnosticScreen)
        if (this.mount === "WALL_LEFT" || this.mount === "WALL_RIGHT") {
            const p0 = isoToScreen(this.position, width, height, cameraX, cameraY, zoom);
            const p1 = isoToScreen(
                { x: this.position.x + sz.x, y: this.position.y + sz.y, z: this.position.z },
                width,
                height,
                cameraX,
                cameraY,
                zoom,
            );
            const dx = p1.x - p0.x;
            const dy = p1.y - p0.y;
            const lenSq = dx * dx + dy * dy;
            if (lenSq < 1) return false;

            const t = ((screenX - p0.x) * dx + (screenY - p0.y) * dy) / lenSq;
            if (t < -0.04 || t > 1.04) return false;

            const wallBottomY = p0.y + t * dy;
            const wallTopY = wallBottomY - sz.z * ISO_STAGE.BLOCK_Z_PX * zoom;
            const pad = 6;
            return screenY >= wallTopY - pad && screenY <= wallBottomY + pad;
        }

        const center = this.getWorldCenter();
        const hx = sz.x * 0.55;
        const hy = sz.y * 0.55;
        const hz = sz.z;

        const base = isoToScreen(center, width, height, cameraX, cameraY, zoom);
        const top = isoToScreen({ x: center.x, y: center.y, z: center.z + hz }, width, height, cameraX, cameraY, zoom);
        const left = isoToScreen({ x: center.x - hx, y: center.y + hy, z: center.z }, width, height, cameraX, cameraY, zoom);
        const right = isoToScreen({ x: center.x + hx, y: center.y - hy, z: center.z }, width, height, cameraX, cameraY, zoom);

        const pad = 8;
        const minX = Math.min(left.x, right.x, base.x) - pad;
        const maxX = Math.max(left.x, right.x, base.x) + pad;
        const minY = top.y - pad;
        const maxY = Math.max(base.y, left.y, right.y) + pad;

        return screenX >= minX && screenX <= maxX && screenY >= minY && screenY <= maxY;
    }

    abstract draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        renderCtx: PropRenderContext,
    ): void;
}
