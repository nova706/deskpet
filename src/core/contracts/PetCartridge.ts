import type { ActivityBehavior } from "./ActivityBehavior";
import type { MiniGame } from "./MiniGame";
import type { PersonalityTuning } from "./PersonalityTuning";
import type { PetRenderer } from "./PetRenderer";

export interface PetCartridge {
    readonly id: string;
    readonly label: string;
    readonly tuning: PersonalityTuning;
    createRenderer(): PetRenderer;
    createGames(): MiniGame[];
    createActivities?(): ActivityBehavior[];
}
