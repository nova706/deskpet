import type { PropMount, SerializedPropPlacement, Vec3 } from "./Grid3D";
import type { HabitatProp } from "./HabitatProp";

export interface PropDefinition {
    readonly propId: string;
    readonly label: string;
    readonly category: "FURNITURE" | "WALL" | "DECOR" | "UTILITY";
    readonly size: Vec3;
    readonly mount: PropMount;
    readonly solid: boolean;
    readonly flippable: boolean;
    readonly defaultOrigin: Vec3;
    create(placement: SerializedPropPlacement): HabitatProp;
}
