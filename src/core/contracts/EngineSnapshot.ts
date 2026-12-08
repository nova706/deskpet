import type { Activity, ActivityState } from "./Activity";
import type { Emotion } from "./Emotion";
import type { GameRenderState } from "./MiniGame";
import type { StatKey } from "./PersonalityTuning";
import type { Trigger, TriggerPayload } from "./Trigger";

export interface EngineSnapshot {
    readonly emotion: Emotion;
    readonly previousEmotion: Emotion;
    readonly transitioned: boolean;
    readonly firedTrigger: Trigger | null;
    readonly triggerPayload: TriggerPayload | null;
    readonly activity: ActivityState;
    readonly previousActivity: Activity;
    readonly wantsToPlay: boolean;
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
}
