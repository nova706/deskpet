import type { ActivityId } from "../../../core/contracts/Activity";
import type { EngineSnapshot } from "../../../core/contracts/EngineSnapshot";
import type { HabitatController } from "../../../core/contracts/PetRenderer";
import { HabitatLayout } from "../../../core/models/HabitatLayout";
import { OrbActivity } from "../activities/OrbActivityIds";
import { AskToPlayRoutine } from "../activities/routines/AskToPlayRoutine";
import { AtGlassRoutine } from "../activities/routines/AtGlassRoutine";
import { IdleRoamRoutine } from "../activities/routines/IdleRoamRoutine";
import { InvestigatingRoutine } from "../activities/routines/InvestigatingRoutine";
import { JammingRoutine } from "../activities/routines/JammingRoutine";
import type { OrbActivityRoutine, RoutineContext } from "../activities/routines/OrbActivityRoutine";
import { SleepingRoutine } from "../activities/routines/SleepingRoutine";
import { SulkingRoutine } from "../activities/routines/SulkingRoutine";
import { TantrumRoutine } from "../activities/routines/TantrumRoutine";
import { ZoomiesRoutine } from "../activities/routines/ZoomiesRoutine";
import type { OrbNavigator3D } from "./OrbNavigator3D";
import type { OrbEmoteType } from "./OrbPoseCatalog";

export interface ActivityChoreography {
    bounceY: number;
    roll: number;
    breathScale: number;
    squash: number;
    eyeOverride: OrbEmoteType | null;
    particleToSpawn: { symbol: string; color: string } | null;
}

export class OrbActivityChoreographer {
    private readonly layout: HabitatLayout;
    private readonly routines = new Map<ActivityId, OrbActivityRoutine>();
    private readonly fallbackRoutine = new IdleRoamRoutine();
    private lastActivity: ActivityId = OrbActivity.NONE;
    private phase = 0;

    constructor(layout: HabitatLayout = new HabitatLayout()) {
        this.layout = layout;
        this.routines.set(OrbActivity.NONE, this.fallbackRoutine);
        this.routines.set(OrbActivity.AT_GLASS, new AtGlassRoutine());
        this.routines.set(OrbActivity.ASK_TO_PLAY, new AskToPlayRoutine());
        this.routines.set(OrbActivity.SLEEPING, new SleepingRoutine());
        this.routines.set(OrbActivity.INVESTIGATING, new InvestigatingRoutine());
        this.routines.set(OrbActivity.JAMMING, new JammingRoutine());
        this.routines.set(OrbActivity.TANTRUM, new TantrumRoutine());
        this.routines.set(OrbActivity.SULKING, new SulkingRoutine());
        this.routines.set(OrbActivity.ZOOMIES, new ZoomiesRoutine());
    }

    getActivePoiId(): string | undefined {
        return this.routines.get(this.lastActivity)?.getActivePoiId?.();
    }

    update(
        dtSec: number,
        snapshot: EngineSnapshot,
        vitality: number,
        navigator: OrbNavigator3D,
        habitat?: HabitatController,
    ): ActivityChoreography {
        const act = snapshot.activity.type;
        const justStarted = act !== this.lastActivity;
        this.lastActivity = act;

        this.phase += dtSec * (0.7 + 0.3 * vitality);

        const routine = this.routines.get(act) ?? this.fallbackRoutine;
        const ctx: RoutineContext = {
            dtSec,
            phase: this.phase,
            vitality,
            snapshot,
            navigator,
            layout: this.layout,
            habitat,
        };

        if (justStarted) {
            routine.enter?.(ctx);
        }

        return routine.update(ctx);
    }
}
