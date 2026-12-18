import { CoreActivity } from "../contracts/Activity";
import type { EngineSnapshot } from "../contracts/EngineSnapshot";
import { PROP_PALETTE, type HabitatProp, type PropRenderContext } from "../contracts/HabitatProp";
import type { HabitatShowcaseHandle, ShowcaseTarget } from "../contracts/HabitatStudio";
import type { ExteriorScenePainter } from "../contracts/HabitatTheme";
import type { HabitatPropCatalog } from "../engine/HabitatPropCatalog";
import type { BaseHabitatProp } from "./BaseHabitatProp";
import { HabitatAtmospherePainter } from "./HabitatAtmospherePainter";
import { drawIsoBox, drawIsoDiamond } from "./IsoCanvasHelper";
import { ISO_STAGE, isoToScreen } from "./IsoProjection";

export interface RegisteredExteriorTheme {
    readonly id: string;
    readonly label: string;
    readonly painter: ExteriorScenePainter<CanvasRenderingContext2D>;
}

export class HabitatShowcaseController implements HabitatShowcaseHandle<CanvasRenderingContext2D> {
    private target: ShowcaseTarget | null = null;
    private previewProp: HabitatProp | null = null;
    private isFocused = false;
    private timeSec = 0;
    private overrideHour: number | null = null;
    private readonly atmosphere = new HabitatAtmospherePainter();

    constructor(
        private readonly catalog: HabitatPropCatalog,
        private readonly exteriors: readonly RegisteredExteriorTheme[],
    ) {}

    getExteriors(): readonly RegisteredExteriorTheme[] {
        return this.exteriors;
    }

    isActive(): boolean {
        return this.target !== null;
    }

    getTarget(): ShowcaseTarget | null {
        return this.target;
    }

    exit(): void {
        this.target = null;
        this.previewProp = null;
    }

    inspectProp(propId: string): void {
        const def = this.catalog.get(propId);
        if (!def) return;
        this.target = { kind: "PROP", id: propId };
        this.previewProp = def.create({
            propId: def.propId,
            position: { x: 5, y: 5, z: 0 },
            flipped: false,
        });
    }

    inspectExterior(exteriorId: string): void {
        if (!this.exteriors.some((e) => e.id === exteriorId)) return;
        this.target = { kind: "EXTERIOR", id: exteriorId };
        this.previewProp = null;
    }

    stepTarget(delta: -1 | 1): ShowcaseTarget | null {
        const allTargets: ShowcaseTarget[] = [
            ...this.exteriors.map((e) => ({ kind: "EXTERIOR" as const, id: e.id })),
            ...this.catalog.getAll().map((p) => ({ kind: "PROP" as const, id: p.propId })),
        ];
        if (allTargets.length === 0) return null;

        const currentIdx = allTargets.findIndex((t) =>
            t.kind === "PROP" && this.target?.kind === "PROP"
                ? t.id === this.target.id
                : t.kind === "EXTERIOR" && this.target?.kind === "EXTERIOR"
                  ? t.id === this.target.id
                  : false,
        );

        const nextIdx =
            currentIdx < 0
                ? delta > 0
                    ? 0
                    : allTargets.length - 1
                : (currentIdx + delta + allTargets.length) % allTargets.length;

        const next = allTargets[nextIdx];
        if (next.kind === "PROP") this.inspectProp(next.id);
        else this.inspectExterior(next.id);
        return next;
    }

    toggleFlip(): void {
        const prop = this.previewProp as BaseHabitatProp | null;
        if (!prop) return;
        prop.setFlipped?.(!prop.flipped);
        if (prop.mount === "WALL_LEFT" || prop.mount === "WALL_RIGHT") {
            (prop as { mount: string }).mount = prop.flipped ? "WALL_LEFT" : "WALL_RIGHT";
        }
    }

    toggleFocused(): void {
        this.isFocused = !this.isFocused;
    }

    tapCurrent(): void {
        this.previewProp?.onTap?.();
    }

    setTimeOfDay(hour: number | null): void {
        this.overrideHour = hour;
    }

    update(dtSec: number, timeOfDay?: number): void {
        if (!this.target) return;
        this.timeSec += dtSec;
        if (timeOfDay !== undefined) {
            this.overrideHour = timeOfDay;
        }
        this.atmosphere.update(dtSec);
    }

    render(ctx: CanvasRenderingContext2D, width: number, height: number, snapshot: EngineSnapshot): void {
        if (!this.target) return;

        const now = new Date();
        const liveHour = now.getHours() + now.getMinutes() / 60;
        const activeHour = this.overrideHour ?? liveHour;

        const defaultCamY = ((ISO_STAGE.GRID_W + ISO_STAGE.GRID_D) * 0.5) * ISO_STAGE.TILE_HALF_H;
        const renderCtx: PropRenderContext = {
            width,
            height,
            cameraX: 0,
            cameraY: defaultCamY,
            zoom: ISO_STAGE.DEFAULT_ZOOM,
            activeProp: this.isFocused ? (this.previewProp ?? undefined) : undefined,
            isPropDocked: this.isFocused,
            activity: this.isFocused ? CoreActivity.SLEEPING : snapshot.activity.type,
            isCharging: this.isFocused || snapshot.charging,
            audioLevel: this.isFocused ? 0.85 : snapshot.noiseLevel,
            audioBands: this.isFocused ? [0.85, 0.7, 0.6, 0.5] : snapshot.audioBands,
            timeOfDay: activeHour,
            snapshot,
        };

        if (this.target.kind === "EXTERIOR") {
            const entry = this.exteriors.find((e) => e.id === this.target?.id) ?? this.exteriors[0];
            if (!entry) return;

            const exteriorCtx: PropRenderContext = {
                ...renderCtx,
                cameraX: 0,
                cameraY: -125,
                zoom: 0.92,
            };

            const tod = entry.painter.resolveTheme(exteriorCtx.timeOfDay);
            entry.painter.draw(ctx, this.timeSec, exteriorCtx, tod);

            this.drawHeader(
                ctx,
                width,
                `EXTERIOR: ${entry.label.toUpperCase()}`,
                `TOD ${exteriorCtx.timeOfDay.toFixed(1)}h`,
            );
            return;
        }

        // Clean studio radial backdrop for individual props
        const bg = ctx.createRadialGradient(width * 0.5, height * 0.45, 20, width * 0.5, height * 0.5, height * 0.72);
        bg.addColorStop(0, "#131e36");
        bg.addColorStop(1, "#060a14");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        if (this.previewProp) {
            this.renderPropPedestal(ctx, width, height, renderCtx, this.previewProp);
        }
    }

    private renderPropPedestal(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        renderCtx: PropRenderContext,
        prop: HabitatProp,
    ): void {
        const sz = prop.getEffectiveSize();
        const spanX = Math.max(2, sz.x + 1.5);
        const spanY = Math.max(2, sz.y + 1.5);
        const zoom = sz.z >= 6 ? 1.35 : 1.65;
        const center = prop.getWorldCenter();

        const cameraY = (center.x + center.y) * ISO_STAGE.TILE_HALF_H - sz.z * ISO_STAGE.BLOCK_Z_PX * 0.42;
        const cameraX = (center.x - center.y) * ISO_STAGE.TILE_HALF_W;
        const stageProj = isoToScreen(center, width, height, cameraX, cameraY, zoom);

        ctx.save();
        ctx.translate(stageProj.x, stageProj.y);
        ctx.scale(zoom, zoom);
        drawIsoBox(ctx, spanX, spanY, 0.35, {
            top: "#18243d",
            left: "#11192b",
            right: "#0b111f",
            stroke: PROP_PALETTE.STROKE,
            strokeWidth: 1.4,
        });
        drawIsoDiamond(ctx, spanX - 0.25, spanY - 0.25, "rgba(0,0,0,0)", "rgba(56, 189, 248, 0.35)", 1.2);
        ctx.restore();

        const light = prop.getLightSource?.(this.timeSec, this.isFocused, renderCtx);
        if (light) {
            this.atmosphere.drawFloorBounceLights(
                ctx,
                width,
                height,
                cameraX,
                cameraY,
                zoom,
                { x: -99, y: -99, z: 0 },
                PROP_PALETTE.CYAN,
                [light],
            );
        }

        const shafts = prop.getFloorLightShafts?.(this.timeSec, renderCtx);
        if (shafts) {
            this.atmosphere.drawFloorLightShafts(ctx, width, height, cameraX, cameraY, zoom, shafts, renderCtx.timeOfDay);
        }

        const mirrorX = prop.flipped ? -1 : 1;
        ctx.save();
        ctx.translate(stageProj.x, stageProj.y);
        ctx.scale(zoom * mirrorX, zoom);
        prop.draw(ctx, this.timeSec, this.isFocused, renderCtx);
        prop.drawActiveOverlay?.(ctx, this.timeSec, this.isFocused, renderCtx);
        ctx.restore();

        const def = this.catalog.get(prop.propId);
        this.drawHeader(
            ctx,
            width,
            def ? def.label.toUpperCase() : prop.propId,
            `${sz.x}x${sz.y}x${sz.z} | ${prop.mount}${prop.flipped ? " | FLIPPED" : ""}`,
        );
    }

    private drawHeader(ctx: CanvasRenderingContext2D, width: number, title: string, subtitle: string): void {
        ctx.save();
        ctx.textAlign = "center";
        ctx.fillStyle = "#f1f5f9";
        ctx.font = "bold 13px monospace";
        ctx.fillText(title, width * 0.5, 24);

        ctx.fillStyle = PROP_PALETTE.CYAN;
        ctx.font = "11px monospace";
        ctx.fillText(subtitle, width * 0.5, 40);
        ctx.restore();
    }
}
