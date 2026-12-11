import type { HabitatProp, PropCollisionBox, PropConstructor, PropStance } from "../contracts/HabitatProp";
import type { IsoPoint } from "./IsoProjection";

export type OpenSpotKind = "SLEEP" | "JAM" | "SULK" | "ROAM" | "FRONT";

export interface OpenSpot {
    readonly kind: OpenSpotKind;
    readonly position: IsoPoint;
    readonly lookAt?: { readonly yaw: number; readonly pitch: number };
}

export interface ResolvedSpot {
    readonly key: string;
    readonly inspectStance: PropStance;
    readonly useStance: PropStance;
    readonly prop?: HabitatProp;
}

export class HabitatLayout {
    private readonly propSpots: ResolvedSpot[];
    private readonly openSpots: ResolvedSpot[];

    constructor(
        private readonly props: readonly HabitatProp[] = [],
        private readonly rawOpenSpots: readonly OpenSpot[] = [],
    ) {
        this.propSpots = props.map((prop, i) => ({
            key: `prop:${i}`,
            inspectStance: prop.getInspectStance(),
            useStance: prop.getUseStance(),
            prop,
        }));

        this.openSpots = rawOpenSpots.map((spot, i) => {
            const stance: PropStance = {
                position: spot.position,
                yaw: spot.lookAt?.yaw ?? 0,
                pitch: spot.lookAt?.pitch ?? 0,
            };
            return {
                key: `spot:${i}`,
                inspectStance: stance,
                useStance: stance,
            };
        });
    }

    getProps(): readonly HabitatProp[] {
        return this.props;
    }

    getCollisionBoxes(): PropCollisionBox[] {
        return this.props.map((p) => p.getCollisionBox());
    }

    findProps<T extends HabitatProp>(ctor: PropConstructor<T>): T[] {
        return this.props.filter((p): p is T => p instanceof ctor);
    }

    hasProp<T extends HabitatProp>(ctor: PropConstructor<T>): boolean {
        return this.props.some((p) => p instanceof ctor);
    }

    getKeyForProp(prop: HabitatProp): string | undefined {
        return this.propSpots.find((s) => s.prop === prop)?.key;
    }

    getByKey(key: string): ResolvedSpot | undefined {
        return (
            this.propSpots.find((s) => s.key === key) ??
            this.openSpots.find((s) => s.key === key)
        );
    }

    pickSpot(
        propClasses: readonly PropConstructor[],
        openKind?: OpenSpotKind,
        excludeKey?: string,
    ): ResolvedSpot {
        const candidates: ResolvedSpot[] = [];

        for (const spot of this.propSpots) {
            if (spot.prop && propClasses.some((ctor) => spot.prop instanceof ctor)) {
                candidates.push(spot);
            }
        }

        if (openKind) {
            this.rawOpenSpots.forEach((raw, i) => {
                if (raw.kind === openKind) {
                    candidates.push(this.openSpots[i]);
                }
            });
        }

        if (candidates.length === 0) {
            const fallbackStance: PropStance = {
                position: { gx: 3.5, gy: 3.5, gz: 0.45 },
                yaw: 0,
                pitch: 0,
            };
            return {
                key: "fallback-center",
                inspectStance: fallbackStance,
                useStance: fallbackStance,
            };
        }

        const filtered =
            excludeKey && candidates.length > 1
                ? candidates.filter((c) => c.key !== excludeKey)
                : candidates;

        return filtered[Math.floor(Math.random() * filtered.length)];
    }

    pickRandomProp(excludeKey?: string): ResolvedSpot | undefined {
        if (this.propSpots.length === 0) return undefined;
        const filtered =
            excludeKey && this.propSpots.length > 1
                ? this.propSpots.filter((s) => s.key !== excludeKey)
                : this.propSpots;
        return filtered[Math.floor(Math.random() * filtered.length)];
    }
}
