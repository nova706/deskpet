export interface HabitatThemePalette {
    readonly backdropFill: string;
    readonly ceilingTop: string;
    readonly ceilingBottom: string;
    readonly backWallTop: string;
    readonly backWallBottom: string;
    readonly sideWallFill: string;
    readonly wallRibStroke: string;
    readonly floorTop: string;
    readonly floorBottom: string;
    readonly floorGridStroke: string;
    readonly seamStroke: string;
    readonly baseboardStroke: string;
    readonly bezelStroke: string;
    readonly fixtureGlowColor: string;
    readonly moteColor: string;
}

export const CYBER_LOFT_THEME: HabitatThemePalette = {
    backdropFill: "#080b12",
    ceilingTop: "#0b101b",
    ceilingBottom: "#0f1624",
    backWallTop: "#121a2b",
    backWallBottom: "#162033",
    sideWallFill: "#0d1320",
    wallRibStroke: "#1c2840",
    floorTop: "#101726",
    floorBottom: "#182236",
    floorGridStroke: "rgba(86, 156, 214, 0.14)",
    seamStroke: "#263552",
    baseboardStroke: "rgba(56, 189, 248, 0.22)",
    bezelStroke: "#1c273d",
    fixtureGlowColor: "#38bdf8",
    moteColor: "#cbe8ff",
};
