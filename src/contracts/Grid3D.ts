export interface Vec3 {
    readonly x: number;
    readonly y: number;
    readonly z: number;
}

export type PropMount = "FLOOR" | "SURFACE" | "WALL_LEFT" | "WALL_RIGHT" | "CEILING";

export interface SerializedPropPlacement {
    readonly propId: string;
    readonly position: Vec3;
    readonly flipped?: boolean;
}
