import { AskToPlayBehavior } from "../../../engine/activities/AskToPlayBehavior";
import { AtGlassBehavior } from "../../../engine/activities/AtGlassBehavior";
import { InvestigatingBehavior } from "../../../engine/activities/InvestigatingBehavior";
import { PropInteractBehavior } from "../../../engine/activities/PropInteractBehavior";
import { SleepingBehavior } from "../../../engine/activities/SleepingBehavior";
import { CoreActivity } from "../../../contracts/Activity";
import type { ActivityBehavior } from "../../../contracts/ActivityBehavior";
import { Emotion } from "../../../contracts/Emotion";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../../../contracts/HardwareHAL";
import type { MiniGame } from "../../../contracts/MiniGame";
import type { PetCartridge } from "../../../contracts/PetCartridge";
import type { HabitatController, PetRenderer } from "../../../contracts/PetRenderer";
import { HabitatPropPainter } from "../../../scene/HabitatPropPainter";
import { createCyberLoftHabitat } from "../../habitats/CyberLoftHabitat";
import { ArcadeProp } from "../../props/ArcadeProp";
import { BedProp } from "../../props/BedProp";
import { SpeakersProp } from "../../props/SpeakersProp";
import { JammingBehavior } from "./activities/JammingBehavior";
import { OrbActivity } from "./activities/OrbActivityIds";
import { SulkingBehavior } from "./activities/SulkingBehavior";
import { TantrumBehavior } from "./activities/TantrumBehavior";
import { ZoomiesBehavior } from "./activities/ZoomiesBehavior";
import { OrbLabyrinthGame } from "./games/OrbLabyrinthGame";
import { OrbBotRenderer } from "./OrbBotRenderer";
import { OrbBotTuning } from "./OrbBotTuning";
import { CYBER_LOFT_THEME } from "../../themes/CyberLoftTheme";
import { HabitatViewport } from "../../../scene/HabitatViewport";

export class OrbBotCartridge implements PetCartridge {
    readonly id = "orb-bot";
    readonly label = "Orb Bot";
    readonly tuning = new OrbBotTuning();

    private readonly habitat = createCyberLoftHabitat(CYBER_LOFT_THEME);
    private readonly propPainter = new HabitatPropPainter(this.habitat.props);

    createViewport(): HabitatController {
        return new HabitatViewport(this.habitat.layout.grid);
    }

    createRenderer(): PetRenderer {
        return new OrbBotRenderer(
            this.habitat.layout,
            this.propPainter,
            this.habitat.theme,
            this.habitat.drawShell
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
