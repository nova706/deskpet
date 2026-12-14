import type { ActivityId } from "../../../core/contracts/Activity";
import type { EngineSnapshot } from "../../../core/contracts/EngineSnapshot";
import type { HabitatController } from "../../../core/contracts/PetRenderer";
import { HabitatLayout } from "../../../core/habitat/HabitatLayout";
import type { IsoPoint } from "../../../core/habitat/IsoProjection";
import { OrbActivity } from "../activities/OrbActivityIds";
import { AskToPlayRoutine } from "../activities/routines/AskToPlayRoutine";
import { AtGlassRoutine } from "../activities/routines/AtGlassRoutine";
import { IdleRoamRoutine } from "../activities/routines/IdleRoamRoutine";
import { InvestigatingRoutine } from "../activities/routines/InvestigatingRoutine";
import { JammingRoutine } from "../activities/routines/JammingRoutine";
import type { OrbActivityRoutine, RoutineContext } from "../activities/routines/OrbActivityRoutine";
import { PropInteractRoutine } from "../activities/routines/PropInteractRoutine";
import { SleepingRoutine } from "../activities/routines/SleepingRoutine";
import { SulkingRoutine } from "../activities/routines/SulkingRoutine";
import { TantrumRoutine } from "../activities/routines/TantrumRoutine";
import { ZoomiesRoutine } from "../activities/routines/ZoomiesRoutine";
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
    private lastActivity: ActivityId = OrbActivity.NONE;
    private lastElapsedMs = 0;
    private lastTarget: IsoPoint = { gx: 3.5, gy: 3.5, gz: 0.45 };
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

        const trackedHabitat: HabitatController | undefined = habitat
            ? {
                setTarget: (target, speedMultiplier) => {
                    this.lastTarget = {
                        gx: target.gx ?? this.lastTarget.gx,
                        gy: target.gy ?? this.lastTarget.gy,
                        gz: target.gz ?? this.lastTarget.gz,
                    };
                    habitat.setTarget(target, speedMultiplier);
                },
                setFreeFloating: (free) => habitat.setFreeFloating(free),
                setDockProp: (prop) => habitat.setDockProp(prop),
            }
            : undefined;

        const routine = this.routines.get(act) ?? this.fallbackRoutine;
        const ctx: RoutineContext = {
            dtSec,
            phase: this.phase,
            vitality,
            snapshot,
            navigator,
            layout: this.layout,
            habitat: trackedHabitat,
            isAtTarget: (threshold = 0.25) => {
                const hab = snapshot.habitat;
                const dist = Math.hypot(
                    this.lastTarget.gx - hab.gx,
                    this.lastTarget.gy - hab.gy,
                    this.lastTarget.gz - hab.gz,
                );
                return dist <= threshold;
            },
        };

        if (justStarted) {
            navigator.setHopStyle(null);
            routine.enter?.(ctx);
        }
        navigator.syncEmotionGait(snapshot.emotion);

        return routine.update(ctx);
    }
}
