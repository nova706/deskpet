import type { SerializedPropPlacement } from "../contracts/Grid3D";
import type { HabitatProp } from "../contracts/HabitatProp";
import type { PropDefinition } from "../contracts/PropCatalog";

export class HabitatPropCatalog {
    private readonly definitions = new Map<string, PropDefinition>();

    register(def: PropDefinition): this {
        this.definitions.set(def.propId, def);
        return this;
    }

    registerAll(defs: readonly PropDefinition[]): this {
        for (const def of defs) {
            this.register(def);
        }
        return this;
    }

    get(propId: string): PropDefinition | undefined {
        return this.definitions.get(propId);
    }

    getAll(): readonly PropDefinition[] {
        return [...this.definitions.values()];
    }

    createInstance(placement: SerializedPropPlacement): HabitatProp | null {
        const def = this.definitions.get(placement.propId);
        if (!def) return null;
        return def.create(placement);
    }
}
