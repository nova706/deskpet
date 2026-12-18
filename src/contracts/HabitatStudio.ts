import type { EngineSnapshot, HabitatSnapshot } from "./EngineSnapshot";
import type { SerializedPropPlacement, Vec3 } from "./Grid3D";
import type { HabitatProp } from "./HabitatProp";
import type { HabitatController } from "./PetRenderer";
import type { PropDefinition } from "./PropCatalog";

export interface PropCatalogReader {
    get(propId: string): PropDefinition | undefined;
    getAll(): readonly PropDefinition[];
}

export interface HabitatEditorHandle<TCanvasCtx = unknown> {
    isActive(): boolean;
    setActive(active: boolean): void;
    getSelectedProp(): HabitatProp | null;
    isCurrentSelectionValid(): boolean;
    addPropFromCatalog(propId: string): void;
    removeSelected(): void;
    flipSelected(): void;
    moveSelectedTo(targetOrigin: Vec3): void;
    saveLayout(): void;
    resetToDefault(): void;
    setFocusHandler(handler: ((prop: HabitatProp) => void) | undefined): void;
    onChange(listener: () => void): () => void;
    handlePointer(
        screenX: number,
        screenY: number,
        down: boolean,
        justPressed: boolean,
        justReleased: boolean,
        hab: HabitatSnapshot,
        dtSec: number,
        habitat?: HabitatController,
    ): void;
    renderOverlay(ctx: TCanvasCtx, width: number, height: number, hab: HabitatSnapshot): void;
}

export type ShowcaseTarget =
    | { readonly kind: "PROP"; readonly id: string }
    | { readonly kind: "EXTERIOR"; readonly id: string };

export interface HabitatShowcaseHandle<TCanvasCtx = unknown> {
    getExteriors(): ReadonlyArray<{ readonly id: string; readonly label: string }>;
    isActive(): boolean;
    getTarget(): ShowcaseTarget | null;
    exit(): void;
    inspectProp(propId: string): void;
    inspectExterior(exteriorId: string): void;
    stepTarget(delta: -1 | 1): ShowcaseTarget | null;
    toggleFlip(): void;
    toggleFocused(): void;
    tapCurrent(): void;
    setTimeOfDay(hour: number | null): void;
    update(dtSec: number, timeOfDay?: number): void;
    render(ctx: TCanvasCtx, width: number, height: number, snapshot: EngineSnapshot): void;
}

export interface HabitatStudioBridge<TCanvasCtx = unknown> {
    readonly catalog: PropCatalogReader;
    readonly editor: HabitatEditorHandle<TCanvasCtx>;
    readonly showcase: HabitatShowcaseHandle<TCanvasCtx>;
    readonly defaultPlacements: readonly SerializedPropPlacement[];
}
