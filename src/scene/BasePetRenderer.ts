import type { EngineSnapshot } from "../contracts/EngineSnapshot";
import type { HabitatProp } from "../contracts/HabitatProp";
import type { ExteriorScenePainter, HabitatEnvironmentMode, HabitatThemePalette } from "../contracts/HabitatTheme";
import type { HabitatController, PetRenderer } from "../contracts/PetRenderer";
import type { HabitatLayout } from "./HabitatLayout";
import type { HabitatPropPainter } from "./HabitatPropPainter";
import { HabitatStageRenderer, type HabitatShellDrawFn, type StagePassOptions } from "./HabitatStageRenderer";

export abstract class BasePetRenderer implements PetRenderer<CanvasRenderingContext2D> {
    protected readonly stage: HabitatStageRenderer;
    private timeOfDayOverride: number | null = null;

    constructor(
        protected readonly layout: HabitatLayout,
        propPainter: HabitatPropPainter,
        theme: HabitatThemePalette,
        environmentMode: HabitatEnvironmentMode,
        exteriorPainter: ExteriorScenePainter<CanvasRenderingContext2D>,
        customShellDraw?: HabitatShellDrawFn,
    ) {
        this.stage = new HabitatStageRenderer(
            propPainter,
            theme,
            environmentMode,
            exteriorPainter,
            customShellDraw,
        );
    }

    setTimeOfDay(hour: number | null): void {
        this.timeOfDayOverride = hour;
    }

    update(dtSec: number, snapshot: EngineSnapshot, habitat?: HabitatController): void {
        this.stage.update(dtSec, snapshot);
        this.onUpdatePet(dtSec, snapshot, habitat);
    }

    render(ctx: CanvasRenderingContext2D, width: number, height: number, snapshot: EngineSnapshot): void {
        this.stage.clearBackdrop(ctx, width, height);

        const stageOpts: StagePassOptions = {
            width,
            height,
            snapshot,
            activeProp: this.getActiveProp(snapshot),
            petAccentColor: this.getPetAccentColor(snapshot),
            petShadowRadius: this.getPetShadowRadius(snapshot),
            audioLevel: this.getStageAudioLevel(snapshot),
            isPropDocked: this.isPetDocked(snapshot),
            timeOfDay: this.timeOfDayOverride ?? undefined,
        };

        const backdropAlpha = this.getBackdropAlpha(snapshot);
        if (backdropAlpha > 0.02) {
            this.stage.renderBackdropPass(ctx, stageOpts, backdropAlpha);
        }

        this.onRenderPetAndOverlays(ctx, width, height, snapshot);

        if (!snapshot.activeGame) {
            this.stage.renderForegroundPass(ctx, stageOpts);
        }
    }

    protected getBackdropAlpha(snapshot: EngineSnapshot): number {
        return snapshot.activeGame ? 0 : 1;
    }

    protected getActiveProp(_snapshot: EngineSnapshot): HabitatProp | undefined {
        return undefined;
    }

    protected isPetDocked(_snapshot: EngineSnapshot): boolean {
        return false;
    }

    protected getStageAudioLevel(snapshot: EngineSnapshot): number {
        return snapshot.noiseLevel;
    }

    protected abstract getPetAccentColor(snapshot: EngineSnapshot): string;
    protected abstract getPetShadowRadius(snapshot: EngineSnapshot): number;
    protected abstract onUpdatePet(dtSec: number, snapshot: EngineSnapshot, habitat?: HabitatController): void;
    protected abstract onRenderPetAndOverlays(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        snapshot: EngineSnapshot,
    ): void;
}
