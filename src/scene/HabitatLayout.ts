import { SerializedPropPlacement } from "../contracts/Grid3D";
import type { HabitatProp, PropConstructor, PropStance } from "../contracts/HabitatProp";
import { HabitatThemePalette } from "../contracts/HabitatTheme";
import { HabitatGrid, type SpotZone } from "../engine/HabitatGrid";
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
    readonly theme: HabitatThemePalette;
    readonly props: readonly HabitatProp[];
    readonly layout: HabitatLayout;
    readonly drawShell?: HabitatShellDrawFn;
}

export class HabitatLayout {
    readonly grid = new HabitatGrid();
    private readonly propSpots: ResolvedSpot[] = [];

    constructor(private readonly props: readonly HabitatProp[] = []) {
        this.rebuildGrid();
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
            (this.props as HabitatProp[]).splice(0, this.props.length, ...rebuilt);
            this.rebuildGrid();
        }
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
        filtered = filtered.filter((s) => s.reachable !== false)
        return filtered[Math.floor(Math.random() * filtered.length)];
    }
}
