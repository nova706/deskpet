import { projectEnclosurePoint } from "../../../core/models/HabitatLayout";
import { ArcadeProp } from "./props/ArcadeProp";
import { BedProp } from "./props/BedProp";
import { ChargerProp } from "./props/ChargerProp";
import type { HabitatProp, PropRenderContext } from "./props/HabitatProp";
import { HoloTerminalProp } from "./props/HoloTerminalProp";
import { SpeakersProp } from "./props/SpeakersProp";
import { WindowProp } from "./props/WindowProp";

export function createDefaultLoftProps(): HabitatProp[] {
    return [
        // Back wall (z = 0..0.08)
        new WindowProp("prop-window", "inv-window-view", -1.45, -0.18, 0.0),
        new SpeakersProp("prop-speakers", "jam-speakers-front", 1.05, 1.0, 0.08),
        // Ceiling-suspended magnetic sleep dock (y = -1.0 is ceiling plane)
        new BedProp("prop-bed", "sleep-nest-main", -0.95, -1.0, 0.24),
        // Wrap-around Holo-Terminal ring (y = 1.0 is floor plane)
        new HoloTerminalProp("prop-holo-terminal", "inv-holo-terminal", -0.15, 1.0, 0.26),
        // Side walls (mid-depth)
        new ChargerProp("prop-charger", "sleep-charge-bay", -2.30, 1.0, 0.42),
        new ArcadeProp("prop-arcade", "inv-arcade-screen", 2.34, 1.0, 0.46),
    ];
}

export class HabitatPropPainter {
    private timeSec = 0;
    private readonly sortedProps: HabitatProp[];

    constructor(props: readonly HabitatProp[] = createDefaultLoftProps()) {
        this.sortedProps = [...props].sort((a, b) => a.z - b.z);
    }

    getByPoiId(poiId: string): HabitatProp | undefined {
        return this.sortedProps.find((p) => p.poiId === poiId);
    }

    update(dtSec: number): void {
        this.timeSec += dtSec;
    }

    drawBehindOrb(ctx: CanvasRenderingContext2D, orbZ: number, renderCtx: PropRenderContext): void {
        for (const prop of this.sortedProps) {
            if (prop.z <= orbZ) {
                this.renderProp(ctx, prop, renderCtx, false);
            }
        }
    }

    drawInFrontOfOrb(ctx: CanvasRenderingContext2D, orbZ: number, renderCtx: PropRenderContext): void {
        for (const prop of this.sortedProps) {
            if (prop.z > orbZ) {
                this.renderProp(ctx, prop, renderCtx, false);
            }
            const frontZ = prop.frontShellZ ?? prop.z;
            if (prop.drawForegroundLayer && frontZ > orbZ) {
                this.renderProp(ctx, prop, renderCtx, true);
            }
        }
    }

    private renderProp(
        ctx: CanvasRenderingContext2D,
        prop: HabitatProp,
        renderCtx: PropRenderContext,
        foregroundOnly: boolean,
    ): void {
        const proj = projectEnclosurePoint(
            { x: prop.x, y: prop.y, z: prop.z },
            renderCtx.width,
            renderCtx.height,
            renderCtx.cameraX,
        );
        if (proj.x < -180 || proj.x > renderCtx.width + 180) return;

        const isFocused = renderCtx.activePoiId === prop.poiId;

        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.scale(proj.depthScale, proj.depthScale);
        if (foregroundOnly) {
            prop.drawForegroundLayer?.(ctx, this.timeSec, isFocused, renderCtx);
        } else {
            prop.draw(ctx, this.timeSec, isFocused, renderCtx);
        }
        ctx.restore();
    }
}
