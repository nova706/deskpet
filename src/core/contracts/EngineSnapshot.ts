import type { ActivityId, ActivityState } from "./Activity";
import type { Emotion } from "./Emotion";
import type { GameRenderState } from "./MiniGame";
import type { StatKey } from "./PersonalityTuning";
import type { Trigger, TriggerPayload } from "./Trigger";

export interface HabitatSnapshot {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly vx: number;
    readonly vy: number;
    readonly vz: number;
    readonly cameraX: number;
    readonly depthScale: number;
    readonly depthFog: number;
    readonly squashX: number;
    readonly squashY: number;
    readonly isBracing: boolean;
    readonly joltIntensity: number;
}

export interface EngineSnapshot {
    readonly emotion: Emotion;
    readonly previousEmotion: Emotion;
    readonly transitioned: boolean;
    readonly firedTrigger: Trigger | null;
    readonly triggerPayload: TriggerPayload | null;
    readonly activity: ActivityState;
    readonly previousActivity: ActivityId;
    readonly availableActivities: ReadonlyArray<{ id: ActivityId; label: string }>;
    readonly wantsToPlay: boolean;
    readonly refusedInteraction: boolean;
    readonly habitat: HabitatSnapshot;
    readonly stats: Record<StatKey, number>;
    readonly rawStats: Record<StatKey, number>;
    readonly gaze: { x: number; y: number };
    readonly imu: {
        tiltX: number;
        tiltY: number;
        accelX: number;
        accelY: number;
        accelZ: number;
    };
    readonly touch: { down: boolean; justPressed: boolean; x: number; y: number };
    readonly pinch: { active: boolean; ratio: number; angle: number };
    readonly battery: number;
    readonly charging: boolean;
    readonly lowBattery: boolean;
    readonly activeGame: GameRenderState | null;
    readonly audioBands: readonly [number, number, number, number];
    readonly noiseLevel: number;
    readonly isMusic: boolean;
}
