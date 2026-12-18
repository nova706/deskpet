import type { ActivityBehavior } from "./ActivityBehavior";
import type { HabitatStudioBridge } from "./HabitatStudio";
import type { MiniGame } from "./MiniGame";
import type { PersonalityTuning } from "./PersonalityTuning";
import type { HabitatController, PetRenderer } from "./PetRenderer";

export interface PetCartridge {
    readonly id: string;
    readonly label: string;
    readonly tuning: PersonalityTuning;
    createRenderer(): PetRenderer;
    createViewport(): HabitatController;
    createGames(): MiniGame[];
    createActivities(): ActivityBehavior[];
    getStudioBridge(): HabitatStudioBridge;
}
