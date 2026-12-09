import { AskToPlayBehavior } from "../../core/activities/AskToPlayBehavior";
import { AtGlassBehavior } from "../../core/activities/AtGlassBehavior";
import { InvestigatingBehavior } from "../../core/activities/InvestigatingBehavior";
import { PropInteractBehavior } from "../../core/activities/PropInteractBehavior";
import { SleepingBehavior } from "../../core/activities/SleepingBehavior";
import type { ActivityBehavior } from "../../core/contracts/ActivityBehavior";
import type { MiniGame } from "../../core/contracts/MiniGame";
import type { PetCartridge } from "../../core/contracts/PetCartridge";
import type { PetRenderer } from "../../core/contracts/PetRenderer";
import { JammingBehavior } from "./activities/JammingBehavior";
import { SulkingBehavior } from "./activities/SulkingBehavior";
import { TantrumBehavior } from "./activities/TantrumBehavior";
import { ZoomiesBehavior } from "./activities/ZoomiesBehavior";
import { OrbLabyrinthGame } from "./games/OrbLabyrinthGame";
import { createOrbBotHabitatLayout } from "./OrbBotHabitatLayout";
import { OrbBotRenderer } from "./OrbBotRenderer";
import { OrbBotTuning } from "./OrbBotTuning";

export class OrbBotCartridge implements PetCartridge {
    readonly id = "orb-bot";
    readonly label = "Orb Bot";
    readonly tuning = new OrbBotTuning();
    private readonly layout = createOrbBotHabitatLayout();

    createRenderer(): PetRenderer {
        return new OrbBotRenderer(this.layout);
    }

    createGames(): MiniGame[] {
        return [new OrbLabyrinthGame()];
    }

    createActivities(): ActivityBehavior[] {
        return [
            new SleepingBehavior(),
            new PropInteractBehavior(this.layout),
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
