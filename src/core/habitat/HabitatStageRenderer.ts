import type { EngineSnapshot } from "../contracts/EngineSnapshot";
import type { HabitatProp, PropRenderContext } from "../contracts/HabitatProp";
import type { HabitatThemePalette } from "../contracts/HabitatTheme";
import { Trigger } from "../contracts/Trigger";
import { HabitatAtmospherePainter } from "./HabitatAtmospherePainter";
import { HabitatPropPainter } from "./HabitatPropPainter";
import { computeIsoDepth, isoToScreen } from "./IsoProjection";
import { HabitatShellDrawFn, IsoRoomPainter } from "./IsoRoomPainter";

export interface StagePassOptions {
    readonly width: number;
    readonly height: number;
    readonly snapshot: EngineSnapshot;
    readonly activeProp?: HabitatProp;
    readonly isPropDocked?: boolean;
    readonly petAccentColor: string;
    readonly petShadowRadius: number;
    readonly audioLevel?: number;
    readonly timeOfDay?: number;
}

interface GlassRipple {
    x: number;
    y: number;
    age: number;
    maxAge: number;
    isKnock: boolean;
}

export class HabitatStageRenderer {
    private readonly roomPainter: IsoRoomPainter;
    private readonly atmospherePainter = new HabitatAtmospherePainter();
    private readonly ripples: GlassRipple[] = [];

    constructor(
        private readonly propPainter: HabitatPropPainter,
        private readonly theme: HabitatThemePalette,
        customShellDraw?: HabitatShellDrawFn,
    ) {
        this.roomPainter = new IsoRoomPainter(this.theme, customShellDraw);
    }

    spawnTapRipple(screenX: number, screenY: number, isKnock = false): void {
        this.ripples.push({
            x: screenX,
            y: screenY,
            age: 0,
            maxAge: isKnock ? 0.85 : 0.45,
            isKnock,
        });
    }

    update(dtSec: number, snapshot?: EngineSnapshot): void {
        this.atmospherePainter.update(dtSec);
        this.propPainter.update(dtSec);

        if (snapshot) {
            if (snapshot.firedTrigger === Trigger.GLASS_KNOCK) {
                this.spawnTapRipple(snapshot.touch.x, snapshot.touch.y, true);
            } else if (
                snapshot.firedTrigger === Trigger.NUDGE &&
                snapshot.triggerPayload?.x !== undefined
            ) {
                this.spawnTapRipple(snapshot.touch.x, snapshot.touch.y, false);
            }
        }

        for (let i = this.ripples.length - 1; i >= 0; i--) {
            this.ripples[i].age += dtSec;
            if (this.ripples[i].age >= this.ripples[i].maxAge) {
                this.ripples.splice(i, 1);
            }
        }
    }

    clearBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number): void {
        ctx.fillStyle = this.theme.backdropFill;
        ctx.fillRect(0, 0, width, height);
    }

    buildPropContext(opts: StagePassOptions): PropRenderContext {
        const { width, height, snapshot, activeProp, audioLevel = 0.15 } = opts;
        const hab = snapshot.habitat;
        const now = new Date();
        const liveHour = now.getHours() + now.getMinutes() / 60;

        return {
            width,
            height,
            cameraX: hab.cameraX,
            cameraY: hab.cameraY,
            zoom: hab.zoom,
            activeProp,
            isPropDocked: opts.isPropDocked,
            activity: snapshot.activity.type,
            isCharging: snapshot.charging,
            audioLevel,
            audioBands: snapshot.audioBands,
            timeOfDay: opts.timeOfDay ?? liveHour,
        };
    }

    renderBackdropPass(ctx: CanvasRenderingContext2D, opts: StagePassOptions, alpha = 1): void {
        const { width, height, snapshot, petAccentColor, petShadowRadius } = opts;
        const hab = snapshot.habitat;
        const petPos = { gx: hab.gx, gy: hab.gy, gz: hab.gz };
        const petDepth = computeIsoDepth(petPos);
        const propCtx = this.buildPropContext(opts);

        ctx.save();
        ctx.globalAlpha = alpha;

        this.roomPainter.drawShell(ctx, width, height, hab.cameraX, hab.cameraY, hab.zoom);
        this.atmospherePainter.drawFloorBounceLights(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            petPos,
            petAccentColor,
            this.propPainter.collectLightSources(propCtx),
        );
        this.roomPainter.drawShell(ctx, width, height, hab.cameraX, hab.cameraY, hab.zoom);
        this.atmospherePainter.drawFloorBounceLights(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            petPos,
            petAccentColor,
            this.propPainter.collectLightSources(propCtx),
        );
        this.atmospherePainter.drawFloorLightShafts(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            this.propPainter.collectFloorLightShafts(propCtx),
        );

        this.propPainter.drawBehindPet(ctx, propCtx, petDepth);

        this.propPainter.drawBehindPet(ctx, propCtx, petDepth);
        this.atmospherePainter.drawDustMotes(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            petDepth,
            false,
            petAccentColor,
        );

        this.drawFloorContactShadow(
            ctx,
            width,
            height,
            hab.gx,
            hab.gy,
            hab.gz,
            petShadowRadius,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
        );

        ctx.restore();
    }

    renderForegroundPass(ctx: CanvasRenderingContext2D, opts: StagePassOptions): void {
        const { width, height, snapshot, petAccentColor } = opts;
        const hab = snapshot.habitat;
        const petDepth = computeIsoDepth({ gx: hab.gx, gy: hab.gy, gz: hab.gz });
        const propCtx = this.buildPropContext(opts);

        this.propPainter.drawInFrontOfPet(ctx, propCtx, petDepth);
        this.propPainter.drawActiveOverlays(ctx, propCtx);
        this.atmospherePainter.drawDustMotes(
            ctx,
            width,
            height,
            hab.cameraX,
            hab.cameraY,
            hab.zoom,
            petDepth,
            true,
            petAccentColor,
        );
        this.drawGlassRipples(ctx);
        this.drawHud(ctx, width, snapshot);
    }

    private drawGlassRipples(ctx: CanvasRenderingContext2D): void {
        for (const r of this.ripples) {
            const p = r.age / r.maxAge;
            const rings = r.isKnock ? [0, 0.22, 0.44] : [0, 0, 0];

            for (const delay of rings) {
                const localP = (p - delay) / (1 - delay);
                if (localP <= 0 || localP >= 1) continue;

                const radius = (r.isKnock ? 46 : 26) * Math.sin(localP * (Math.PI / 2));
                const alpha = (1 - localP) * (r.isKnock ? 0.5 : 0.28);

                ctx.save();
                ctx.strokeStyle = `rgba(180, 235, 255, ${alpha})`;
                ctx.lineWidth = r.isKnock ? 1.8 : 1.25;
                ctx.beginPath();
                ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
        }
    }

    private drawFloorContactShadow(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        gx: number,
        gy: number,
        gz: number,
        radius: number,
        cameraX: number,
        cameraY: number,
        zoom: number,
    ): void {
        const floorPt = isoToScreen({ gx, gy, gz: 0 }, width, height, cameraX, cameraY, zoom);
        const heightFactor = Math.max(0.32, 1 - gz * 0.28);
        const rx = radius * 1.05 * heightFactor;
        const ry = rx * 0.5;
        const alpha = 0.42 * heightFactor;

        const grad = ctx.createRadialGradient(floorPt.x, floorPt.y, 2, floorPt.x, floorPt.y, rx);
        grad.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
        grad.addColorStop(0.65, `rgba(0, 0, 0, ${alpha * 0.4})`);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");

        ctx.save();
        ctx.translate(floorPt.x, floorPt.y);
        ctx.scale(1, ry / Math.max(1, rx));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    private drawHud(ctx: CanvasRenderingContext2D, width: number, snapshot: EngineSnapshot): void {
        if (snapshot.lowBattery || snapshot.charging) {
            ctx.font = "12px monospace";
            ctx.textAlign = "right";
            ctx.fillStyle = snapshot.charging ? "#8cff9a" : "#ff5c5c";
            const pct = Math.round(snapshot.battery * 100);
            ctx.fillText(`${snapshot.charging ? "⚡" : ""}${pct} %`, width - 16, 24);
        }

        if (snapshot.wantsToPlay) {
            const pulse = 0.55 + Math.sin(performance.now() * 0.007) * 0.45;
            ctx.save();
            ctx.globalAlpha = pulse;
            ctx.fillStyle = "#ffe047";
            ctx.font = "bold 13px monospace";
            ctx.textAlign = "center";
            ctx.fillText("★ TAP TO PLAY! ★", width / 2, 30);
            ctx.restore();
        }
    }
}
