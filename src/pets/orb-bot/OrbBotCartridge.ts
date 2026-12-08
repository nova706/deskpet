import type { MiniGame } from "../../core/contracts/MiniGame";
import type { PetCartridge } from "../../core/contracts/PetCartridge";
import type { PetRenderer } from "../../core/contracts/PetRenderer";
import { OrbLabyrinthGame } from "./games/OrbLabyrinthGame";
import { OrbBotRenderer } from "./OrbBotRenderer";
import { OrbBotTuning } from "./OrbBotTuning";

export class OrbBotCartridge implements PetCartridge {
    readonly id = "orb-bot";
    readonly label = "Orb Bot";
    readonly tuning = new OrbBotTuning();

    createRenderer(): PetRenderer {
        return new OrbBotRenderer();
    }

    createGames(): MiniGame[] {
        return [new OrbLabyrinthGame()];
    }
}
