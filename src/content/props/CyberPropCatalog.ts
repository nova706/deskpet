import { PROP_PALETTE } from "../../contracts/HabitatProp";
import { HabitatPropCatalog } from "../../engine/HabitatPropCatalog";
import { ArcadeProp } from "./ArcadeProp";
import { BedProp } from "./BedProp";
import { ChargerProp } from "./ChargerProp";
import { CircuitRugProp } from "./CircuitRugProp";
import { CyberCityExteriorPainter } from "./CyberCityExteriorPainter";
import { CyberPlanterProp } from "./CyberPlantProp";
import { CyberServerRackProp } from "./CyberServerRackProp";
import { HoloTerminalProp } from "./HoloTerminalProp";
import { SpeakersProp } from "./SpeakersProp";
import { WallDiagnosticScreenProp } from "./WallDiagnosticScreenProp";
import { WallNeonBarProp } from "./WallNeonBarProp";
import { WindowProp } from "./WindowProp";

export function createCyberPropCatalog(
    exteriorPainter: CyberCityExteriorPainter = new CyberCityExteriorPainter(),
): HabitatPropCatalog {
    return new HabitatPropCatalog().registerAll([
        {
            propId: "ArcadeProp",
            label: "Arcade Cabinet",
            category: "FURNITURE",
            size: { x: 2, y: 2, z: 7 },
            mount: "FLOOR",
            solid: true,
            flippable: true,
            defaultOrigin: { x: 4, y: 4, z: 0 },
            create: (p) => {
                const prop = new ArcadeProp(p.position);
                prop.setFlipped(Boolean(p.flipped));
                return prop;
            },
        },
        {
            propId: "BedProp",
            label: "Induction Sleep Pod",
            category: "FURNITURE",
            size: { x: 2, y: 2, z: 2 },
            mount: "FLOOR",
            solid: true,
            flippable: true,
            defaultOrigin: { x: 4, y: 4, z: 0 },
            create: (p) => new BedProp(p.position, Boolean(p.flipped)),
        },
        {
            propId: "ChargerProp",
            label: "Plasma Charger Tube",
            category: "UTILITY",
            size: { x: 2, y: 2, z: 7 },
            mount: "FLOOR",
            solid: true,
            flippable: true,
            defaultOrigin: { x: 6, y: 4, z: 0 },
            create: (p) => new ChargerProp(p.position, Boolean(p.flipped)),
        },
        {
            propId: "WindowProp",
            label: "Panoramic City Window",
            category: "WALL",
            size: { x: 0, y: 7, z: 6 },
            mount: "WALL_RIGHT",
            solid: false,
            flippable: true,
            defaultOrigin: { x: 0, y: 3, z: 2 },
            create: (p) => new WindowProp(p.position, Boolean(p.flipped), exteriorPainter),
        },
        {
            propId: "SpeakersProp",
            label: "Cyber-Amp & Towers",
            category: "FURNITURE",
            size: { x: 1, y: 3, z: 4 },
            mount: "FLOOR",
            solid: true,
            flippable: true,
            defaultOrigin: { x: 4, y: 4, z: 0 },
            create: (p) => {
                const prop = new SpeakersProp(p.position);
                prop.setFlipped(Boolean(p.flipped));
                return prop;
            },
        },
        {
            propId: "HoloTerminalProp",
            label: "Hologram Terminal",
            category: "UTILITY",
            size: { x: 2, y: 2, z: 5 },
            mount: "FLOOR",
            solid: true,
            flippable: true,
            defaultOrigin: { x: 5, y: 5, z: 0 },
            create: (p) => {
                const prop = new HoloTerminalProp(p.position);
                prop.setFlipped(Boolean(p.flipped));
                return prop;
            },
        },
        {
            propId: "CircuitRugProp",
            label: "PCB Circuit Rug",
            category: "DECOR",
            size: { x: 4, y: 4, z: 0 },
            mount: "FLOOR",
            solid: false,
            flippable: true,
            defaultOrigin: { x: 4, y: 4, z: 0 },
            create: (p) => {
                const prop = new CircuitRugProp(p.position);
                prop.setFlipped(Boolean(p.flipped));
                return prop;
            },
        },
        {
            propId: "CyberPlanterProp",
            label: "Bioluminescent Planter",
            category: "DECOR",
            size: { x: 1, y: 1, z: 4 },
            mount: "FLOOR",
            solid: true,
            flippable: true,
            defaultOrigin: { x: 6, y: 6, z: 0 },
            create: (p) => new CyberPlanterProp(p.position, Boolean(p.flipped)),
        },
        {
            propId: "CyberServerRackProp",
            label: "Blade Server Rack",
            category: "UTILITY",
            size: { x: 1, y: 1, z: 6 },
            mount: "FLOOR",
            solid: true,
            flippable: true,
            defaultOrigin: { x: 2, y: 2, z: 0 },
            create: (p) => {
                const prop = new CyberServerRackProp(p.position);
                prop.setFlipped(Boolean(p.flipped));
                return prop;
            },
        },
        {
            propId: "WallNeonBarProp",
            label: "Neon Light Bar",
            category: "WALL",
            size: { x: 0, y: 3, z: 1 },
            mount: "WALL_RIGHT",
            solid: false,
            flippable: true,
            defaultOrigin: { x: 0, y: 5, z: 9 },
            create: (p) => new WallNeonBarProp(p.position, Boolean(p.flipped), PROP_PALETTE.CYAN),
        },
        {
            propId: "WallDiagnosticScreenProp",
            label: "Wall Diagnostic Monitor",
            category: "WALL",
            size: { x: 0, y: 2, z: 3 },
            mount: "WALL_RIGHT",
            solid: false,
            flippable: true,
            defaultOrigin: { x: 0, y: 5, z: 5 },
            create: (p) => new WallDiagnosticScreenProp(p.position, Boolean(p.flipped)),
        },
    ]);
}
