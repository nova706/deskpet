import type { ActivityId } from "../../../../contracts/Activity";
import type { EngineSnapshot } from "../../../../contracts/EngineSnapshot";
import type { HabitatController } from "../../../../contracts/PetRenderer";
import { HabitatLayout } from "../../../../scene/HabitatLayout";
import { OrbActivity } from "../activities/OrbActivityIds";
import { AskToPlayRoutine } from "../routines/AskToPlayRoutine";
import { AtGlassRoutine } from "../routines/AtGlassRoutine";
import { IdleRoamRoutine } from "../routines/IdleRoamRoutine";
import { InvestigatingRoutine } from "../routines/InvestigatingRoutine";
import { JammingRoutine } from "../routines/JammingRoutine";
import type { OrbActivityRoutine, RoutineContext } from "../routines/OrbActivityRoutine";
import { PropInteractRoutine } from "../routines/PropInteractRoutine";
import { SleepingRoutine } from "../routines/SleepingRoutine";
import { SulkingRoutine } from "../routines/SulkingRoutine";
import { TantrumRoutine } from "../routines/TantrumRoutine";
import { ZoomiesRoutine } from "../routines/ZoomiesRoutine";
import type { OrbLocomotion } from "./OrbLocomotion";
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
    private readonly routines = new Map<ActivityId, OrbActivityRoutine>();
    private readonly fallbackRoutine = new IdleRoamRoutine();
    private isFirstFrame = true;
    private lastActivity: ActivityId = OrbActivity.NONE;
    private lastElapsedMs = 0;
    private phase = 0;

    constructor(private readonly layout: HabitatLayout) {
        this.routines.set(OrbActivity.NONE, this.fallbackRoutine);
        this.routines.set(OrbActivity.AT_GLASS, new AtGlassRoutine());
        this.routines.set(OrbActivity.ASK_TO_PLAY, new AskToPlayRoutine());
        this.routines.set(OrbActivity.SLEEPING, new SleepingRoutine());
        this.routines.set(OrbActivity.INVESTIGATING, new InvestigatingRoutine());
        this.routines.set(OrbActivity.INTERACTING, new PropInteractRoutine());
        this.routines.set(OrbActivity.JAMMING, new JammingRoutine());
        this.routines.set(OrbActivity.TANTRUM, new TantrumRoutine());
        this.routines.set(OrbActivity.SULKING, new SulkingRoutine());
        this.routines.set(OrbActivity.ZOOMIES, new ZoomiesRoutine());
    }

    getActivePoiId(): string | undefined {
        return this.routines.get(this.lastActivity)?.getActivePoiId?.();
    }

    isDockedAtProp(): boolean {
        return this.routines.get(this.lastActivity)?.isDockedAtProp?.() ?? false;
    }

    update(
        dtSec: number,
        snapshot: EngineSnapshot,
        vitality: number,
        navigator: OrbLocomotion,
        habitat?: HabitatController,
    ): ActivityChoreography {
        const act = snapshot.activity.type;
        const elapsedMs = snapshot.activity.elapsedMs;
        const justStarted = act !== this.lastActivity || elapsedMs < this.lastElapsedMs;
        this.lastActivity = act;
        this.lastElapsedMs = elapsedMs;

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
            isAtTarget: (threshold = 0.25) => habitat?.isAtTarget(threshold) ?? true,
        };

        if (justStarted) {
            navigator.setHopStyle(null);
            navigator.clearLookTarget();
            routine.enter?.(ctx);
        }

        if (this.isFirstFrame) {
            this.isFirstFrame = false;
            habitat?.snapToTarget?.();
            routine.update(ctx);
            habitat?.snapToTarget?.();
        }

        navigator.syncEmotionGait(snapshot.emotion);

        return routine.update(ctx);
    }
}
