import { PropMount, SerializedPropPlacement, Vec3 } from "../contracts/Grid3D";
import type { HabitatProp, PropConstructor, PropStance } from "../contracts/HabitatProp";
import type { ExteriorScenePainter, HabitatEnvironmentMode, HabitatThemePalette } from "../contracts/HabitatTheme";
import { HabitatGrid, PlacementValidation, type SpotZone } from "../engine/HabitatGrid";
import { HabitatShellDrawFn } from "./HabitatStageRenderer";

export interface ResolvedSpot {
    readonly key: string;
    readonly inspectStance: PropStance;
    readonly useStance: PropStance;
    readonly prop?: HabitatProp;
    readonly reachable?: boolean;
}

export interface HabitatDefinition {
    readonly id: string;
    readonly environmentMode: HabitatEnvironmentMode;
    readonly exteriorPainter: ExteriorScenePainter<CanvasRenderingContext2D>;
    readonly theme: HabitatThemePalette;
    readonly props: readonly HabitatProp[];
    readonly layout: HabitatLayout;
    readonly drawShell?: HabitatShellDrawFn;
}

export type HabitatLayoutListener = (props: readonly HabitatProp[]) => void;

export class HabitatLayout {
    readonly grid = new HabitatGrid();
    private readonly propSpots: ResolvedSpot[] = [];
    private readonly listeners = new Set<HabitatLayoutListener>();

    constructor(private readonly props: HabitatProp[] = []) {
        this.rebuildGrid();
    }

    subscribe(listener: HabitatLayoutListener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    private notifyChanged(): void {
        for (const listener of this.listeners) {
            listener(this.props);
        }
    }

    serialize(): SerializedPropPlacement[] {
        return this.props.map((p) => ({
            propId: p.propId,
            position: { ...p.position },
            flipped: p.flipped,
        }));
    }

    applyPlacements(
        saved: readonly SerializedPropPlacement[],
        factory: (item: SerializedPropPlacement) => HabitatProp | null,
    ): void {
        if (saved.length === 0) return;
        const rebuilt: HabitatProp[] = [];
        for (const item of saved) {
            const prop = factory(item);
            if (prop) rebuilt.push(prop);
        }
        if (rebuilt.length > 0) {
            this.replaceProps(rebuilt);
        }
    }

    replaceProps(nextProps: readonly HabitatProp[]): void {
        this.props.splice(0, this.props.length, ...nextProps);
        this.rebuildGrid();
        this.notifyChanged();
    }

    /**
     * Validates placing `candidate` at `targetPos` (with optional flipped override)
     * by building a temporary grid excluding `ignoreProp`.
     */
    validatePlacement(
        candidate: { readonly size: Vec3; readonly mount: PropMount; readonly solid: boolean },
        targetPos: Vec3,
        flipped: boolean,
        ignoreProp?: HabitatProp,
    ): PlacementValidation {
        const tempGrid = new HabitatGrid();
        for (const existing of this.props) {
            if (existing === ignoreProp) continue;
            tempGrid.place(existing.position, existing.getEffectiveSize(), existing.mount, existing.solid);
        }
        const effectiveSize: Vec3 = flipped
            ? { x: candidate.size.y, y: candidate.size.x, z: candidate.size.z }
            : candidate.size;
        return tempGrid.validatePlacement(targetPos, effectiveSize, candidate.mount, candidate.solid);
    }

    addProp(prop: HabitatProp): boolean {
        const check = this.validatePlacement(prop, prop.position, prop.flipped);
        if (!check.valid) return false;
        prop.setGridOrigin?.(check.snappedOrigin);
        this.props.push(prop);
        this.rebuildGrid();
        this.notifyChanged();
        return true;
    }

    removeProp(prop: HabitatProp): boolean {
        const idx = this.props.indexOf(prop);
        if (idx === -1) return false;
        this.props.splice(idx, 1);
        this.rebuildGrid();
        this.notifyChanged();
        return true;
    }

    moveProp(prop: HabitatProp, targetPos: Vec3): boolean {
        if (!this.props.includes(prop)) return false;
        const check = this.validatePlacement(prop, targetPos, prop.flipped, prop);
        if (!check.valid) return false;
        prop.setGridOrigin?.(check.snappedOrigin);
        this.rebuildGrid();
        this.notifyChanged();
        return true;
    }

    flipProp(prop: HabitatProp): boolean {
        if (!this.props.includes(prop)) return false;
        const mutable = prop as HabitatProp & { setFlipped?: (f: boolean) => void };
        if (!mutable.setFlipped) return false;

        const nextFlipped = !prop.flipped;
        const check = this.validatePlacement(prop, prop.position, nextFlipped, prop);
        if (!check.valid) return false;

        mutable.setFlipped(nextFlipped);
        prop.setGridOrigin?.(check.snappedOrigin);
        this.rebuildGrid();
        this.notifyChanged();
        return true;
    }

    rebuildGrid(): void {
        this.grid.clear();
        this.propSpots.length = 0;

        this.props.forEach((prop, i) => {
            const key = `prop:${i}`;
            const effectiveSize = prop.getEffectiveSize();
            const snapped = this.grid.place(prop.position, effectiveSize, prop.mount, prop.solid);
            prop.setGridOrigin?.(snapped);

            const derived = this.grid.deriveStances({
                key,
                origin: snapped,
                size: effectiveSize,
                mount: prop.mount,
                solid: prop.solid,
                frontDir: prop.getEffectiveFrontDir(),
                entryDir: prop.entryDir,
                dockInside: prop.dockInside,
            });

            this.propSpots.push({
                key,
                prop,
                inspectStance: { position: derived.inspectPos },
                useStance: {
                    entryPos: derived.entryPos,
                    position: derived.usePos,
                },
                reachable: derived.reachable
            });
        });
    }

    getProps(): readonly HabitatProp[] {
        return this.props;
    }

    getKeyForProp(prop: HabitatProp): string | undefined {
        return this.propSpots.find((s) => s.prop === prop)?.key;
    }

    getByKey(key: string): ResolvedSpot | undefined {
        return this.propSpots.find((s) => s.key === key);
    }

    pickSpot(propClasses: readonly PropConstructor[], zone: SpotZone = "ANY", excludeKey?: string): ResolvedSpot {
        const candidates = this.propSpots.filter(
            (s) => s.prop && propClasses.some((ctor) => s.prop instanceof ctor),
        );

        if (candidates.length > 0) {
            const filtered =
                excludeKey && candidates.length > 1
                    ? candidates.filter((c) => c.key !== excludeKey)
                    : candidates;
            return filtered[Math.floor(Math.random() * filtered.length)];
        }

        const cell = this.grid.pickWalkableCell(zone);
        const stance: PropStance = { entryPos: cell, position: cell };
        return { key: `grid:${Math.floor(cell.x)},${Math.floor(cell.y)}`, inspectStance: stance, useStance: stance };
    }

    pickRandomProp(excludeKey?: string): ResolvedSpot | undefined {
        if (this.propSpots.length === 0) return undefined;
        let filtered =
            excludeKey && this.propSpots.length > 1
                ? this.propSpots.filter((s) => s.key !== excludeKey)
                : this.propSpots;
        filtered = filtered.filter((s) => s.reachable !== false);
        return filtered[Math.floor(Math.random() * filtered.length)];
    }
}
