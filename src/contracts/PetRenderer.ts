import type { EngineSnapshot, HabitatSnapshot } from "./EngineSnapshot";
import type { Vec3 } from "./Grid3D";
import type { HabitatProp } from "./HabitatProp";
import type { TriggerPayload } from "./Trigger";

interface PanGestureEvent {
    readonly phase: "START" | "MOVE" | "END";
    readonly x: number;
    readonly y: number;
}

export interface HabitatController {
    setDockProp(prop: HabitatProp | null): void;
    setTarget(target: Partial<Vec3>, speedMultiplier?: number): void;
    snapToTarget(): void;
    isAtTarget(threshold?: number): boolean;
    setFreeFloating(free: boolean): void;
    resumeAutoFollow(): void;
    isTouchOnPet(touchX: number, touchY: number): boolean;
    applyCrashImpulse(payload: TriggerPayload): void;
    enrichTouchPayload(payload: TriggerPayload | null, touchX: number, touchY: number): TriggerPayload | null;
    handlePanEvent(panEvent: PanGestureEvent | null, dtSec: number): void;
    step(dtSec: number, accelX: number, accelY: number, accelZ: number, followPet: boolean): HabitatSnapshot;
    setEditMode(enabled: boolean): void;
    focusWorldPoint(pt: Vec3): void;
}

export interface PetRenderer<TCanvasCtx = unknown> {
    update(dtSec: number, snapshot: EngineSnapshot, habitat?: HabitatController): void;
    render(ctx: TCanvasCtx, width: number, height: number, snapshot: EngineSnapshot): void;
    setTimeOfDay(hour: number | null): void;
}
