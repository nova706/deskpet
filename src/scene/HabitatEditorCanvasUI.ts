import type { HabitatProp, PropRenderContext } from "../contracts/HabitatProp";
import type { HabitatEditorHandle, PropCatalogReader } from "../contracts/HabitatStudio";
import type { PropDefinition } from "../contracts/PropCatalog";
import { isoToScreen } from "./IsoProjection";

interface UiButton {
    readonly id: string;
    readonly label: string;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    readonly accent?: string;
}

export class HabitatEditorCanvasUI {
    private drawerOpen = false;
    private scrollOffset = 0;
    private dragStartY: number | null = null;
    private didScroll = false;
    private readonly previewInstances = new Map<string, HabitatProp>();

    private static readonly DRAWER_H = 364;
    private static readonly DRAWER_COLS = 2;
    private static readonly CARD_H = 142;

    constructor(
        private readonly editor: HabitatEditorHandle,
        private readonly catalog: PropCatalogReader,
    ) { }

    isDrawerOpen(): boolean {
        return this.drawerOpen;
    }

    handlePointer(
        x: number,
        y: number,
        down: boolean,
        justPressed: boolean,
        justReleased: boolean,
        width: number,
        height: number,
    ): boolean {
        const active = this.editor.isActive();

        if (!active) {
            if (justPressed && this.hitButton(this.getEntryButton(), x, y)) {
                this.drawerOpen = false;
                this.editor.setActive(true);
                return true;
            }
            return false;
        }

        if (this.drawerOpen) {
            return this.handleDrawerPointer(x, y, down, justPressed, justReleased, width, height);
        }

        if (justPressed) {
            for (const btn of this.getToolbarButtons(width, height)) {
                if (this.hitButton(btn, x, y)) {
                    this.executeToolbarAction(btn.id);
                    return true;
                }
            }
        }

        // Consume pointer events inside toolbar strip
        return y >= height - 46 || (x <= 136 && y <= 36);
    }

    draw(ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number): void {
        if (!this.editor.isActive()) {
            this.drawButton(ctx, this.getEntryButton(), false);
            return;
        }

        for (const btn of this.getToolbarButtons(width, height)) {
            this.drawButton(ctx, btn, btn.id === "catalog" && this.drawerOpen);
        }

        if (this.drawerOpen) {
            this.drawCatalogDrawer(ctx, width, height, timeSec);
        }
    }

    private executeToolbarAction(id: string): void {
        if (id === "done") {
            this.drawerOpen = false;
            this.editor.saveLayout();
            this.editor.setActive(false);
        } else if (id === "catalog") {
            this.drawerOpen = !this.drawerOpen;
        } else if (id === "flip") {
            this.editor.flipSelected();
        } else if (id === "remove") {
            this.editor.removeSelected();
        } else if (id === "reset") {
            this.editor.resetToDefault();
        }
    }

    private handleDrawerPointer(
        x: number,
        y: number,
        down: boolean,
        justPressed: boolean,
        justReleased: boolean,
        width: number,
        height: number,
    ): boolean {
        const drawerTop = height - HabitatEditorCanvasUI.DRAWER_H;
        const closeBtn: UiButton = { id: "close", label: "✕", x: width - 40, y: drawerTop + 8, w: 30, h: 26 };

        if (justPressed) {
            if (y < drawerTop || this.hitButton(closeBtn, x, y)) {
                this.drawerOpen = false;
                this.dragStartY = null;
                return true;
            }
            this.dragStartY = y;
            this.didScroll = false;
            return true;
        }

        if (down && this.dragStartY !== null) {
            const dy = y - this.dragStartY;
            if (Math.abs(dy) > 6) {
                this.didScroll = true;
                this.scrollOffset = Math.max(0, this.scrollOffset - dy);
                this.dragStartY = y;
            }
            return true;
        }

        // Only treat release as a card tap if the press originated inside the drawer
        if (justReleased && this.dragStartY !== null) {
            const wasScroll = this.didScroll;
            this.dragStartY = null;
            this.didScroll = false;
            if (!wasScroll && y >= drawerTop + 40) {
                const picked = this.pickCardAt(x, y, width, drawerTop + 40);
                if (picked) {
                    this.editor.addPropFromCatalog(picked.propId);
                    this.drawerOpen = false;
                }
            }
            return true;
        }

        return true;
    }

    private drawCatalogDrawer(ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number): void {
        const drawerH = HabitatEditorCanvasUI.DRAWER_H;
        const drawerTop = height - drawerH;

        ctx.save();
        ctx.fillStyle = "rgba(10, 16, 30, 0.97)";
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(4, drawerTop, width - 8, drawerH - 4, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#f1f5f9";
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "left";
        ctx.fillText("SELECT PROP TO ADD", 16, drawerTop + 25);

        this.drawButton(ctx, { id: "close", label: "✕", x: width - 40, y: drawerTop + 8, w: 30, h: 26 }, false);

        const defs = this.catalog.getAll();
        const cols = HabitatEditorCanvasUI.DRAWER_COLS;
        const gap = 10;
        const cardW = (width - 28 - gap * (cols - 1)) / cols;
        const cardH = HabitatEditorCanvasUI.CARD_H;
        const listTop = drawerTop + 40;
        const maxScroll = Math.max(0, Math.ceil(defs.length / cols) * (cardH + gap) - (drawerH - 48));
        this.scrollOffset = Math.min(this.scrollOffset, maxScroll);

        ctx.beginPath();
        ctx.rect(8, listTop, width - 16, drawerH - 46);
        ctx.clip();

        defs.forEach((def, idx) => {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const cx = 14 + col * (cardW + gap);
            const cy = listTop + row * (cardH + gap) - this.scrollOffset;
            if (cy + cardH < listTop || cy > height) return;

            this.drawPropCard(ctx, def, cx, cy, cardW, cardH, timeSec);
        });

        ctx.restore();
    }

    private drawPropCard(
        ctx: CanvasRenderingContext2D,
        def: PropDefinition,
        x: number,
        y: number,
        w: number,
        h: number,
        timeSec: number,
    ): void {
        ctx.save();
        ctx.fillStyle = "#162033";
        ctx.strokeStyle = "#364d75";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, 10);
        ctx.fill();
        ctx.stroke();

        const preview = this.getPreviewProp(def);
        const sz = preview.getEffectiveSize();
        const maxDim = Math.max(sz.x, sz.y, sz.z * 0.65, 2.2);
        const thumbZoom = Math.min(1.15, 2.55 / maxDim);
        const center = preview.getWorldCenter();
        const proj = isoToScreen(center, w, h - 24, 0, -sz.z * 8, thumbZoom);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 3, y + 3, w - 6, h - 26);
        ctx.clip();
        ctx.translate(x + proj.x, y + proj.y);
        ctx.scale(thumbZoom, thumbZoom);

        const dummyCtx: PropRenderContext = {
            width: w,
            height: h,
            cameraX: 0,
            cameraY: 0,
            zoom: thumbZoom,
            activity: "NONE",
            isCharging: false,
            audioLevel: 0.25,
            audioBands: [0.25, 0.25, 0.25, 0.25],
            timeOfDay: 12,
        };
        preview.draw(ctx, timeSec, false, dummyCtx);
        ctx.restore();

        ctx.fillStyle = "#f1f5f9";
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        const shortName = def.label.length > 18 ? `${def.label.slice(0, 17)}…` : def.label;
        ctx.fillText(shortName, x + w * 0.5, y + h - 8);
        ctx.restore();
    }

    private pickCardAt(x: number, y: number, width: number, listTop: number): PropDefinition | null {
        const defs = this.catalog.getAll();
        const cols = HabitatEditorCanvasUI.DRAWER_COLS;
        const gap = 10;
        const cardW = (width - 28 - gap * (cols - 1)) / cols;
        const cardH = HabitatEditorCanvasUI.CARD_H;

        for (let idx = 0; idx < defs.length; idx++) {
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const cx = 14 + col * (cardW + gap);
            const cy = listTop + row * (cardH + gap) - this.scrollOffset;
            if (x >= cx && x <= cx + cardW && y >= cy && y <= cy + cardH) {
                return defs[idx];
            }
        }
        return null;
    }

    private getPreviewProp(def: PropDefinition): HabitatProp {
        let inst = this.previewInstances.get(def.propId);
        if (!inst) {
            inst = def.create({ propId: def.propId, position: { x: 0, y: 0, z: 0 }, flipped: false });
            this.previewInstances.set(def.propId, inst);
        }
        return inst;
    }

    private getEntryButton(): UiButton {
        return { id: "enter", label: "✎ EDIT", x: 10, y: 10, w: 66, h: 24 };
    }

    private getToolbarButtons(width: number, height: number): UiButton[] {
        const y = height - 38;
        const hasSel = this.editor.getSelectedProp() !== null;
        const buttons: UiButton[] = [
            { id: "catalog", label: "+ ADD", x: 8, y, w: 62, h: 30, accent: "#38bdf8" },
            { id: "reset", label: "RESET", x: 76, y, w: 56, h: 30 },
            { id: "done", label: "✓ DONE", x: width - 74, y, w: 66, h: 30, accent: "#34d399" },
        ];
        if (hasSel) {
            buttons.push(
                { id: "flip", label: "⇄ FLIP", x: 138, y, w: 64, h: 30 },
                { id: "remove", label: "🗑", x: 208, y, w: 38, h: 30, accent: "#fb7185" },
            );
        }
        return buttons;
    }

    private hitButton(btn: UiButton, x: number, y: number): boolean {
        return x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h;
    }

    private drawButton(ctx: CanvasRenderingContext2D, btn: UiButton, active: boolean): void {
        ctx.save();
        
        ctx.fillStyle = active ? "rgba(56, 189, 248, 0.25)" : "rgba(15, 23, 42, 0.85)";
        ctx.strokeStyle = btn.accent ?? "#475569";
        ctx.lineWidth = 1.3;
        
        ctx.beginPath();
        ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 7);
        ctx.fill();
        ctx.stroke();
        
        ctx.fillStyle = btn.accent ?? "#f1f5f9";
        ctx.font = "bold 11px monospace";
        ctx.textAlign = "center";
        ctx.fillText(btn.label, btn.x + btn.w * 0.5, btn.y + btn.h * 0.64);
        ctx.restore();
    }
}
