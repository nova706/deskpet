import { CoreActivity } from "../../../contracts/Activity";
import type { ActivityBehavior } from "../../../contracts/ActivityBehavior";
import { Emotion } from "../../../contracts/Emotion";
import type { HabitatStudioBridge } from "../../../contracts/HabitatStudio";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type StorageHAL } from "../../../contracts/HardwareHAL";
import type { MiniGame } from "../../../contracts/MiniGame";
import type { PetCartridge } from "../../../contracts/PetCartridge";
import type { HabitatController, PetRenderer } from "../../../contracts/PetRenderer";
import { AskToPlayBehavior } from "../../../engine/activities/AskToPlayBehavior";
import { AtGlassBehavior } from "../../../engine/activities/AtGlassBehavior";
import { InvestigatingBehavior } from "../../../engine/activities/InvestigatingBehavior";
import { PropInteractBehavior } from "../../../engine/activities/PropInteractBehavior";
import { SleepingBehavior } from "../../../engine/activities/SleepingBehavior";
import { HabitatEditorController } from "../../../scene/HabitatEditorController";
import { HabitatPropPainter } from "../../../scene/HabitatPropPainter";
import { HabitatShowcaseController } from "../../../scene/HabitatShowcaseController";
import { HabitatViewport } from "../../../scene/HabitatViewport";
import { createCyberLoftHabitat } from "../../habitats/CyberLoftHabitat";
import { ArcadeProp } from "../../props/ArcadeProp";
import { BedProp } from "../../props/BedProp";
import { CyberCityExteriorPainter } from "../../props/CyberCityExteriorPainter";
import { createCyberPropCatalog } from "../../props/CyberPropCatalog";
import { SpeakersProp } from "../../props/SpeakersProp";
import { CYBER_LOFT_THEME } from "../../themes/CyberLoftTheme";
import { JammingBehavior } from "./activities/JammingBehavior";
import { OrbActivity } from "./activities/OrbActivityIds";
import { SulkingBehavior } from "./activities/SulkingBehavior";
import { TantrumBehavior } from "./activities/TantrumBehavior";
import { ZoomiesBehavior } from "./activities/ZoomiesBehavior";
import { OrbLabyrinthGame } from "./games/OrbLabyrinthGame";
import { OrbBotRenderer } from "./OrbBotRenderer";
import { OrbBotTuning } from "./OrbBotTuning";

export class OrbBotCartridge implements PetCartridge {
    readonly id = "orb-bot";
    readonly label = "Orb Bot";
    readonly tuning = new OrbBotTuning();

    private readonly exteriorPainter = new CyberCityExteriorPainter();
    private readonly catalog = createCyberPropCatalog(this.exteriorPainter);
    private readonly habitat = createCyberLoftHabitat(CYBER_LOFT_THEME, this.exteriorPainter);
    private readonly propPainter = new HabitatPropPainter(this.habitat.props);
    private readonly studioBridge: HabitatStudioBridge<CanvasRenderingContext2D>;

    constructor(storage?: StorageHAL) {
        const defaultPlacements = this.habitat.layout.serialize();
        this.studioBridge = {
            catalog: this.catalog,
            defaultPlacements,
            editor: new HabitatEditorController(
                this.habitat.layout,
                this.propPainter,
                this.catalog,
                defaultPlacements,
                storage,
            ),
            showcase: new HabitatShowcaseController(this.catalog, [
                { id: "cyber-city", label: "Cyber City Skyline", painter: this.exteriorPainter },
            ]),
        };
    }

    getStudioBridge(): HabitatStudioBridge<CanvasRenderingContext2D> {
        return this.studioBridge;
    }

    createViewport(): HabitatController {
        return new HabitatViewport(this.habitat.layout.grid);
    }

    createRenderer(): PetRenderer {
        return new OrbBotRenderer(
            this.habitat.layout,
            this.propPainter,
            this.habitat.theme,
            this.habitat.environmentMode,
            this.habitat.exteriorPainter,
            this.habitat.drawShell,
        );
    }

    createGames(): MiniGame[] {
        return [new OrbLabyrinthGame()];
    }

    createActivities(): ActivityBehavior[] {
        return [
            new SleepingBehavior(),
            new PropInteractBehavior(
                this.habitat.layout,
                (screenX, screenY, cameraX, cameraY, zoom) => {

                    const hit = this.propPainter.hitTest(screenX, screenY, {
                        width: DISPLAY_WIDTH,
                        height: DISPLAY_HEIGHT,
                        cameraX,
                        cameraY,
                        zoom,
                        activity: CoreActivity.NONE,
                        isCharging: false,
                        audioLevel: 0,
                        audioBands: [0, 0, 0, 0],
                        timeOfDay: 0
                    });
                    return hit ? (this.habitat.layout.getKeyForProp(hit) ?? null) : null;
                },
                (prop, ctx) => {
                    if (prop instanceof ArcadeProp && ctx.stats.energy > 35 && ctx.emotion !== Emotion.MAD) {
                        const socialBoost = ctx.stats.social < 55 ? 0.25 : 0;
                        return { activityId: CoreActivity.ASK_TO_PLAY, chance: Math.min(0.85, 0.4 + socialBoost) };
                    }
                    if (prop instanceof SpeakersProp && ctx.stats.energy > 35) {
                        return { activityId: OrbActivity.JAMMING, chance: 0.45 };
                    }
                    if (prop instanceof BedProp && ctx.stats.energy < 60) {
                        return { activityId: CoreActivity.SLEEPING, chance: 0.65 };
                    }
                    return null;
                },
            ),
            new InvestigatingBehavior(),
            new AtGlassBehavior(),
            new AskToPlayBehavior(),
            new JammingBehavior(),
            new TantrumBehavior(),
            new SulkingBehavior(),
            new ZoomiesBehavior(),
        ];
    }
}
