import type { PropRenderContext } from "./HabitatProp";

export type HabitatEnvironmentMode = "INTERIOR" | "EXTERIOR";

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

export interface TimeOfDayTheme {
    readonly skyTop: string;
    readonly skyMid: string;
    readonly skyHorizon: string;
    readonly horizonGlow: string;
    readonly starAlpha: number;
    readonly cityLightAlpha: number;
    readonly beamPrimary: string;
    readonly beamSecondary: string;
    readonly beamAlpha: number;
    readonly floorPoolColor: string;
    readonly floorPoolIntensity: number;
    readonly farSilhouette: string;
    readonly midLeftFace: string;
    readonly midRightFace: string;
    readonly nearLeftFace: string;
    readonly nearRightFace: string;
}

export interface ExteriorScenePainter<TCanvasCtx = unknown> {
    resolveTheme(hour: number): TimeOfDayTheme;
    draw(
        ctx: TCanvasCtx,
        timeSec: number,
        renderCtx: PropRenderContext,
        theme: TimeOfDayTheme,
    ): void;
}
