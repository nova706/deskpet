import type { HabitatSnapshot } from "../contracts/EngineSnapshot";
import type { SerializedPropPlacement, Vec3 } from "../contracts/Grid3D";
import type { HabitatProp } from "../contracts/HabitatProp";
import { HabitatEditorHandle } from "../contracts/HabitatStudio";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type StorageHAL } from "../contracts/HardwareHAL";
import { HabitatController } from "../contracts/PetRenderer";
import { GRID_DIM, GRID_FRONT_GLASS_SUM, HabitatGrid } from "../engine/HabitatGrid";
import type { HabitatPropCatalog } from "../engine/HabitatPropCatalog";
import { PersistenceStore } from "../engine/PersistenceStore";
import type { BaseHabitatProp } from "./BaseHabitatProp";
import type { HabitatLayout } from "./HabitatLayout";
import type { HabitatPropPainter } from "./HabitatPropPainter";
import { drawIsoBox, drawIsoDiamond, translateIso } from "./IsoCanvasHelper";
import { ISO_STAGE, isoLocal, isoToScreen, screenTapToFloorPoint } from "./IsoProjection";

export class HabitatEditorController implements HabitatEditorHandle<CanvasRenderingContext2D> {
    
    private sessionStartPlacements: SerializedPropPlacement[] = [];

    private active = false;
    private selectedProp: HabitatProp | null = null;
    private dragging = false;
    private lastValidPos: Vec3 | null = null;
    private lastValidFlipped = false;
    private readonly store?: PersistenceStore;
    private readonly listeners = new Set<() => void>();
    private onFocusProp?: (prop: HabitatProp) => void;

    private panning = false;
    private pointerDownPos: { readonly x: number; readonly y: number } | null = null;
    private hitOnDown: HabitatProp | null = null;
    private dragActivated = false;

    private dragStartOrigin: Vec3 | null = null;
    private dragStartGrid: Vec3 | null = null;

    constructor(
        private readonly layout: HabitatLayout,
        private readonly propPainter: HabitatPropPainter,
        private readonly catalog: HabitatPropCatalog,
        private readonly defaultPlacements: readonly SerializedPropPlacement[],
        storage?: StorageHAL,
        private readonly storageKey = "orb_habitat_layout_v1",
    ) {
        if (storage) {
            this.store = new PersistenceStore(storage);
            const saved = this.store.load<SerializedPropPlacement[] | null>(this.storageKey, null);
            if (saved && saved.length > 0) {
                this.layout.applyPlacements(saved, (item) => this.catalog.createInstance(item));
                this.propPainter.syncProps(this.layout.getProps());
            }
        }
    }

    onChange(listener: () => void): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    setFocusHandler(handler: (prop: HabitatProp) => void): void {
        this.onFocusProp = handler;
    }

    private emitChange(): void {
        for (const fn of this.listeners) fn();
    }

    isActive(): boolean {
        return this.active;
    }

    setActive(active: boolean): void {
        this.active = active;
        if (active) {
            this.sessionStartPlacements = this.layout.serialize();
        } else {
            this.revertIfInvalid();
            this.selectedProp = null;
            this.dragging = false;
            this.propPainter.setSelectedProp(undefined);
        }
        this.emitChange();
    }

    getSelectedProp(): HabitatProp | null {
        return this.selectedProp;
    }

    isCurrentSelectionValid(): boolean {
        if (!this.selectedProp) return true;
        return this.validatePlacement(this.selectedProp);
    }

    selectProp(prop: HabitatProp | null): void {
        if (this.selectedProp && this.selectedProp !== prop) {
            this.revertIfInvalid();
        }
        this.selectedProp = prop;
        this.propPainter.setSelectedProp(prop ?? undefined);
        if (prop) {
            this.lastValidPos = { ...prop.position };
            this.lastValidFlipped = prop.flipped;
        }
        this.emitChange();
    }

    addPropFromCatalog(propId: string): void {
        const def = this.catalog.get(propId);
        if (!def) return;

        const prop = def.create({
            propId: def.propId,
            position: { ...def.defaultOrigin },
            flipped: false,
        });

        const mutableProps = this.layout.getProps() as HabitatProp[];
        mutableProps.push(prop);
        this.rebuildScene();
        this.selectProp(prop);
        this.onFocusProp?.(prop);
    }

    removeSelected(): void {
        if (!this.selectedProp) return;
        const mutableProps = this.layout.getProps() as HabitatProp[];
        const idx = mutableProps.indexOf(this.selectedProp);
        if (idx >= 0) {
            mutableProps.splice(idx, 1);
            this.selectedProp = null;
            this.propPainter.setSelectedProp(undefined);
            this.lastValidPos = null;
            this.rebuildScene();
            this.emitChange();
        }
    }

    flipSelected(): void {
        const prop = this.selectedProp as BaseHabitatProp | null;
        if (!prop) return;
        const def = this.catalog.get(prop.propId);
        if (def && !def.flippable) return;

        const wasWall = prop.mount === "WALL_LEFT" || prop.mount === "WALL_RIGHT";
        prop.setFlipped(!prop.flipped);

        if (wasWall) {
            const nextMount = prop.flipped ? "WALL_LEFT" : "WALL_RIGHT";
            (prop as { mount: string }).mount = nextMount;
            const sz = prop.getEffectiveSize();

            if (nextMount === "WALL_LEFT") {
                const maxX = Math.max(0, GRID_DIM - sz.x);
                prop.setGridOrigin({
                    x: Math.min(maxX, Math.max(0, prop.position.y)),
                    y: 0,
                    z: prop.position.z,
                });
            } else {
                const maxY = Math.max(0, GRID_DIM - sz.y);
                prop.setGridOrigin({
                    x: 0,
                    y: Math.min(maxY, Math.max(0, prop.position.x)),
                    z: prop.position.z,
                });
            }
        }

        if (this.validatePlacement(prop)) {
            this.lastValidPos = { ...prop.position };
            this.lastValidFlipped = prop.flipped;
        }
        this.rebuildScene();
        if (wasWall) {
            this.onFocusProp?.(prop);
        }
        this.emitChange();
    }

    moveSelectedTo(targetOrigin: Vec3): void {
        const prop = this.selectedProp;
        if (!prop) return;

        const sz = prop.getEffectiveSize();
        const clamped: Vec3 =
            prop.mount === "WALL_LEFT"
                ? {
                    x: Math.max(0, Math.min(GRID_DIM - sz.x, Math.round(targetOrigin.x))),
                    y: 0,
                    z: Math.max(0, Math.min(GRID_DIM - sz.z, Math.round(targetOrigin.z))),
                }
                : prop.mount === "WALL_RIGHT"
                    ? {
                        x: 0,
                        y: Math.max(0, Math.min(GRID_DIM - sz.y, Math.round(targetOrigin.y))),
                        z: Math.max(0, Math.min(GRID_DIM - sz.z, Math.round(targetOrigin.z))),
                    }
                    : {
                        x: Math.max(0, Math.min(GRID_DIM - sz.x, Math.round(targetOrigin.x))),
                        y: Math.max(0, Math.min(GRID_DIM - sz.y, Math.round(targetOrigin.y))),
                        z: Math.max(0, Math.min(GRID_DIM - sz.z, Math.round(targetOrigin.z))),
                    };

        prop.setGridOrigin?.(clamped);
        if (this.validatePlacement(prop)) {
            this.lastValidPos = { ...prop.position };
            this.lastValidFlipped = prop.flipped;
        }
        this.rebuildScene();
        this.emitChange();
    }

    saveLayout(): void {
        if (!this.store) return;
        this.revertIfInvalid();
        this.store.save<SerializedPropPlacement[]>(this.storageKey, this.layout.serialize());
        this.emitChange();
    }

    resetToDefault(): void {
        this.selectedProp = null;
        this.lastValidPos = null;
        this.propPainter.setSelectedProp(undefined);

        const restoreSource =
            this.sessionStartPlacements.length > 0
                ? this.sessionStartPlacements
                : this.defaultPlacements;

        this.layout.applyPlacements(restoreSource, (item) => this.catalog.createInstance(item));
        this.propPainter.syncProps(this.layout.getProps());
        this.emitChange();
    }

    handlePointer(
        screenX: number,
        screenY: number,
        down: boolean,
        justPressed: boolean,
        justReleased: boolean,
        hab: HabitatSnapshot,
        dtSec: number,
        habitat?: HabitatController,
    ): void {
        if (!this.active) return;

        if (justPressed) {
            const renderCtx = {
                width: DISPLAY_WIDTH,
                height: DISPLAY_HEIGHT,
                cameraX: hab.cameraX,
                cameraY: hab.cameraY,
                zoom: hab.zoom,
                activity: "NONE",
                isCharging: false,
                audioLevel: 0,
                audioBands: [0, 0, 0, 0] as const,
                timeOfDay: 12,
            };

            const hit =
                this.selectedProp && this.selectedProp.hitTestScreen(screenX, screenY, renderCtx)
                    ? this.selectedProp
                    : this.propPainter.hitTest(screenX, screenY, renderCtx, false);

            this.pointerDownPos = { x: screenX, y: screenY };
            this.hitOnDown = hit;
            this.dragActivated = false;

            if (hit && hit === this.selectedProp) {
                this.dragging = true;
                this.panning = false;
                this.dragStartOrigin = { ...hit.position };
                this.dragStartGrid = this.screenToPropGrid(screenX, screenY, hit, hab);
            } else {
                this.dragging = false;
                this.panning = true;
                habitat?.handlePanEvent({ phase: "START", x: screenX, y: screenY }, 0);
            }
            return;
        }

        if (down && this.pointerDownPos) {
            const moveDist = Math.hypot(screenX - this.pointerDownPos.x, screenY - this.pointerDownPos.y);
            if (moveDist > 5) {
                this.dragActivated = true;
            }

            if (this.dragging && this.dragActivated && this.selectedProp && this.dragStartOrigin && this.dragStartGrid) {
                const currentGrid = this.screenToPropGrid(screenX, screenY, this.selectedProp, hab);
                const nextOrigin: Vec3 = {
                    x: this.dragStartOrigin.x + Math.round(currentGrid.x - this.dragStartGrid.x),
                    y: this.dragStartOrigin.y + Math.round(currentGrid.y - this.dragStartGrid.y),
                    z: this.dragStartOrigin.z + Math.round(currentGrid.z - this.dragStartGrid.z),
                };

                if (
                    nextOrigin.x !== this.selectedProp.position.x ||
                    nextOrigin.y !== this.selectedProp.position.y ||
                    nextOrigin.z !== this.selectedProp.position.z
                ) {
                    this.moveSelectedTo(nextOrigin);
                }
            } else if (this.panning) {
                habitat?.handlePanEvent({ phase: "MOVE", x: screenX, y: screenY }, dtSec);
            }
        }

        if (justReleased) {
            if (this.panning) {
                habitat?.handlePanEvent({ phase: "END", x: screenX, y: screenY }, dtSec);
            }

            // Clean tap (< 5px movement): select tapped prop or deselect on empty floor
            if (!this.dragActivated) {
                this.selectProp(this.hitOnDown);
            } else if (this.dragging) {
                this.revertIfInvalid();
                this.emitChange();
            }

            this.dragging = false;
            this.panning = false;
            this.dragActivated = false;
            this.pointerDownPos = null;
            this.hitOnDown = null;
            this.dragStartOrigin = null;
            this.dragStartGrid = null;
        }
    }

    private screenToPropGrid(screenX: number, screenY: number, prop: HabitatProp, hab: HabitatSnapshot): Vec3 {
        if (prop.mount === "WALL_LEFT" || prop.mount === "WALL_RIGHT") {
            const worldX = (screenX - DISPLAY_WIDTH * 0.5) / hab.zoom + hab.cameraX;
            const worldY = (screenY - DISPLAY_HEIGHT * 0.5) / hab.zoom + hab.cameraY;

            if (prop.mount === "WALL_LEFT") {
                const gx = worldX / ISO_STAGE.TILE_HALF_W;
                const baseWorldY = gx * ISO_STAGE.TILE_HALF_H;
                const gz = (baseWorldY - worldY) / ISO_STAGE.BLOCK_Z_PX;
                return { x: gx, y: 0, z: gz };
            } else {
                const gy = -worldX / ISO_STAGE.TILE_HALF_W;
                const baseWorldY = gy * ISO_STAGE.TILE_HALF_H;
                const gz = (baseWorldY - worldY) / ISO_STAGE.BLOCK_Z_PX;
                return { x: 0, y: gy, z: gz };
            }
        }

        return screenTapToFloorPoint(
            screenX,
            screenY,
            DISPLAY_WIDTH,
            DISPLAY_HEIGHT,
            hab.cameraX,
            hab.cameraY,
            0,
            hab.zoom,
        );
    }

    renderOverlay(ctx: CanvasRenderingContext2D, width: number, height: number, hab: HabitatSnapshot): void {
        if (!this.active) return;

        this.drawEditGrid(ctx, width, height, hab);

        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(10, 10, 118, 22, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "left";
        ctx.fillText("EDIT MODE", 18, 25);
        ctx.restore();

        if (!this.selectedProp) return;

        const prop = this.selectedProp;
        const sz = prop.getEffectiveSize();
        const valid = this.validatePlacement(prop);
        const reachable = valid && this.isFrontApproachReachable(prop);

        const strokeColor = !valid ? "#fb7185" : reachable ? "#34d399" : "#fbbf24";
        const fillColor = !valid
            ? "rgba(251, 113, 133, 0.26)"
            : reachable
              ? "rgba(52, 211, 153, 0.22)"
              : "rgba(251, 191, 36, 0.24)";
        const center = prop.getWorldCenter();
        const proj = isoToScreen(center, width, height, hab.cameraX, hab.cameraY, hab.zoom);

        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.scale(hab.zoom, hab.zoom);

        if (prop.mount === "WALL_LEFT" || prop.mount === "WALL_RIGHT") {
            drawIsoBox(ctx, Math.max(0.25, sz.x), Math.max(0.25, sz.y), Math.max(0.5, sz.z), {
                top: fillColor,
                left: fillColor,
                right: fillColor,
                stroke: strokeColor,
                strokeWidth: 2,
            });
        } else {
            drawIsoDiamond(ctx, sz.x, sz.y, fillColor, strokeColor, 2.0);
            if (sz.z > 0) {
                translateIso(ctx, 0, 0, sz.z);
                drawIsoDiamond(ctx, sz.x, sz.y, "rgba(0,0,0,0)", strokeColor, 1.3);
                translateIso(ctx, 0, 0, -sz.z);
            }

            // Subtle front-face indicator along getEffectiveFrontDir()
            const front = prop.getEffectiveFrontDir();
            const len = Math.hypot(front.dx, front.dy) || 1;
            const nx = front.dx / len;
            const ny = front.dy / len;
            const hx = sz.x * 0.5;
            const hy = sz.y * 0.5;

            const tip = isoLocal(nx * (hx + 0.32), ny * (hy + 0.32), 0);
            const wingL = isoLocal(
                nx * (hx + 0.04) - ny * 0.22,
                ny * (hy + 0.04) + nx * 0.22,
                0,
            );
            const wingR = isoLocal(
                nx * (hx + 0.04) + ny * 0.22,
                ny * (hy + 0.04) - nx * 0.22,
                0,
            );

            ctx.fillStyle = strokeColor;
            ctx.beginPath();
            ctx.moveTo(tip.x, tip.y);
            ctx.lineTo(wingL.x, wingL.y);
            ctx.lineTo(wingR.x, wingR.y);
            ctx.closePath();
            ctx.fill();
        }

        ctx.restore();
    }

    private validatePlacement(target: HabitatProp): boolean {
        const scratch = new HabitatGrid();

        for (const p of this.layout.getProps()) {
            if (p === target) continue;
            scratch.place(p.position, p.getEffectiveSize(), p.mount, p.solid);
        }

        return scratch.canPlace(target.position, target.getEffectiveSize(), target.mount, target.solid);
    }

    private revertIfInvalid(): void {
        if (!this.selectedProp || !this.lastValidPos) return;

        if (!this.validatePlacement(this.selectedProp)) {
            const prop = this.selectedProp as BaseHabitatProp;
            prop.setFlipped?.(this.lastValidFlipped);
            prop.setGridOrigin?.({ ...this.lastValidPos });
            this.rebuildScene();
        }
    }

    private rebuildScene(): void {
        this.layout.rebuildGrid();
        this.propPainter.syncProps(this.layout.getProps());
    }

    private drawEditGrid(ctx: CanvasRenderingContext2D, width: number, height: number, hab: HabitatSnapshot): void {
        const sel = this.selectedProp;
        if (!sel) return;

        const project = (x: number, y: number, z: number) =>
            isoToScreen({ x, y, z }, width, height, hab.cameraX, hab.cameraY, hab.zoom);

        if (sel.mount === "FLOOR" || sel.mount === "SURFACE") {
            const c00 = project(0, 0, 0);
            const cW0 = project(GRID_DIM, 0, 0);
            const c0D = project(0, GRID_DIM, 0);
            const cutRightGy = Math.max(0, Math.min(GRID_DIM, GRID_FRONT_GLASS_SUM - GRID_DIM));
            const cutLeftGx = Math.max(0, Math.min(GRID_DIM, GRID_FRONT_GLASS_SUM - GRID_DIM));
            const cGlassR = project(GRID_DIM, cutRightGy, 0);
            const cGlassL = project(cutLeftGx, GRID_DIM, 0);

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(c00.x, c00.y);
            ctx.lineTo(cW0.x, cW0.y);
            ctx.lineTo(cGlassR.x, cGlassR.y);
            ctx.lineTo(cGlassL.x, cGlassL.y);
            ctx.lineTo(c0D.x, c0D.y);
            ctx.closePath();
            ctx.clip();

            ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
            ctx.lineWidth = 1;

            for (let gx = 0; gx <= GRID_DIM; gx++) {
                const a = project(gx, 0, 0);
                const b = project(gx, GRID_DIM, 0);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }

            for (let gy = 0; gy <= GRID_DIM; gy++) {
                const a = project(0, gy, 0);
                const b = project(GRID_DIM, gy, 0);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }

            for (let x = 0; x < GRID_DIM; x++) {
                for (let y = 0; y < GRID_DIM; y++) {
                    if (x + y >= GRID_FRONT_GLASS_SUM) continue;
                    if (!this.layout.grid.isWalkable(x, y)) {
                        const p0 = project(x, y, 0);
                        const p1 = project(x + 1, y, 0);
                        const p2 = project(x + 1, y + 1, 0);
                        const p3 = project(x, y + 1, 0);
                        ctx.fillStyle = "rgba(251, 113, 133, 0.08)";
                        ctx.beginPath();
                        ctx.moveTo(p0.x, p0.y);
                        ctx.lineTo(p1.x, p1.y);
                        ctx.lineTo(p2.x, p2.y);
                        ctx.lineTo(p3.x, p3.y);
                        ctx.closePath();
                        ctx.fill();
                    }
                }
            }

            ctx.restore();
            return;
        }

        if (sel.mount === "WALL_LEFT" || sel.mount === "WALL_RIGHT") {
            ctx.save();
            ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
            ctx.lineWidth = 1;
            const isLeft = sel.mount === "WALL_LEFT";

            for (let u = 0; u <= GRID_DIM; u++) {
                const a = isLeft ? project(u, 0, 0) : project(0, u, 0);
                const b = isLeft ? project(u, 0, GRID_DIM) : project(0, u, GRID_DIM);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }
            for (let z = 0; z <= GRID_DIM; z++) {
                const a = isLeft ? project(0, 0, z) : project(0, 0, z);
                const b = isLeft ? project(GRID_DIM, 0, z) : project(0, GRID_DIM, z);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }
            ctx.restore();
        }
    }

    private isFrontApproachReachable(target: HabitatProp): boolean {
        if (target.mount === "WALL_LEFT" || target.mount === "WALL_RIGHT" || target.mount === "CEILING") {
            return true;
        }

        // 1. Check global BFS reachability from the room center (catches boxed-in pockets)
        const key = this.layout.getKeyForProp(target);
        if (key) {
            const spot = this.layout.getByKey(key);
            if (spot && spot.reachable === false) {
                return false;
            }
        }

        // 2. Check that at least one cell directly in front of the prop's front/entry face is walkable
        const cx = Math.round(target.position.x);
        const cy = Math.round(target.position.y);
        const sz = target.getEffectiveSize();
        const sx = Math.max(1, Math.round(sz.x));
        const sy = Math.max(1, Math.round(sz.y));

        const dir = target.dockInside && target.entryDir
            ? target.entryDir
            : target.getEffectiveFrontDir();

        const frontCells: Array<{ x: number; y: number }> = [];

        if (dir.dx !== 0 && dir.dy !== 0) {
            frontCells.push({
                x: dir.dx > 0 ? cx + sx : cx - 1,
                y: dir.dy > 0 ? cy + sy : cy - 1,
            });
        } else if (dir.dx !== 0) {
            const fx = dir.dx > 0 ? cx + sx : cx - 1;
            for (let dy = 0; dy < sy; dy++) {
                frontCells.push({ x: fx, y: cy + dy });
            }
        } else if (dir.dy !== 0) {
            const fy = dir.dy > 0 ? cy + sy : cy - 1;
            for (let dx = 0; dx < sx; dx++) {
                frontCells.push({ x: cx + dx, y: fy });
            }
        }

        if (frontCells.length === 0) return true;

        return frontCells.some((cell) => this.layout.grid.isWalkable(cell.x, cell.y));
    }
}
