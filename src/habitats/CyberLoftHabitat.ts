import type { HabitatProp } from "../core/contracts/HabitatProp";
import { CYBER_LOFT_THEME, type HabitatThemePalette } from "../core/contracts/HabitatTheme";
import { HabitatLayout, type OpenSpot } from "../core/habitat/HabitatLayout";
import { ArcadeProp } from "../props/ArcadeProp";
import { BedProp } from "../props/BedProp";
import { ChargerProp } from "../props/ChargerProp";
import { HoloTerminalProp } from "../props/HoloTerminalProp";
import { SpeakersProp } from "../props/SpeakersProp";
import { WindowProp } from "../props/WindowProp";

export interface HabitatDefinition {
    readonly id: string;
    readonly theme: HabitatThemePalette;
    readonly props: readonly HabitatProp[];
    readonly layout: HabitatLayout;
}

const CYBER_LOFT_OPEN_SPOTS: readonly OpenSpot[] = [
    { kind: "SLEEP", position: { x: 0.35, y: 0.78, z: 0.26 } },
    { kind: "JAM", position: { x: 0.0, y: 0.18, z: 0.52 } },
    { kind: "SULK", position: { x: -2.38, y: 0.82, z: 0.12 } },
    { kind: "SULK", position: { x: 2.38, y: 0.82, z: 0.12 } },
    { kind: "ROAM", position: { x: -1.75, y: -0.08, z: 0.38 } },
    { kind: "ROAM", position: { x: -0.78, y: -0.18, z: 0.32 } },
    { kind: "ROAM", position: { x: 0.0, y: 0.08, z: 0.44 } },
    { kind: "ROAM", position: { x: 0.82, y: -0.15, z: 0.36 } },
    { kind: "ROAM", position: { x: 1.78, y: 0.12, z: 0.45 } },
];

export function createCyberLoftHabitat(): HabitatDefinition {
    const props: HabitatProp[] = [
        new WindowProp(-0.15, -0.05, 0.0),
        new BedProp(1.92, 0.16, 0.04),
        new SpeakersProp(1.05, 1.0, 0.08),
        new HoloTerminalProp(-0.15, 1.0, 0.26),
        new ChargerProp(-2.05, 1.0, 0.36),
        new ArcadeProp(2.28, 1.0, 0.42),
    ];

    return {
        id: "cyber-loft",
        theme: CYBER_LOFT_THEME,
        props,
        layout: new HabitatLayout(props, CYBER_LOFT_OPEN_SPOTS),
    };
}
