import { PROP_PALETTE, type HabitatProp } from "../core/contracts/HabitatProp";
import { CYBER_LOFT_THEME, type HabitatThemePalette } from "../core/contracts/HabitatTheme";
import { HabitatLayout, type OpenSpot } from "../core/habitat/HabitatLayout";
import type { HabitatShellDrawFn, IsoRoomGeometry } from "../core/habitat/IsoRoomPainter";
import { ArcadeProp } from "../props/ArcadeProp";
import { BedProp } from "../props/BedProp";
import { ChargerProp } from "../props/ChargerProp";
import { CircuitRugProp } from "../props/CircuitRugProp";
import { CyberPlanterProp } from "../props/CyberPlantProp";
import { CyberServerRackProp } from "../props/CyberServerRackProp";
import { HoloTerminalProp } from "../props/HoloTerminalProp";
import { SpeakersProp } from "../props/SpeakersProp";
import { WallDiagnosticScreenProp } from "../props/WallDiagnosticScreenPorp";
import { WallNeonBarProp } from "../props/WallNeonBarProp";
import { WindowProp } from "../props/WindowProp";

export interface HabitatDefinition {
    readonly id: string;
    readonly theme: HabitatThemePalette;
    readonly props: readonly HabitatProp[];
    readonly layout: HabitatLayout;
    readonly drawShell?: HabitatShellDrawFn;
}

const CYBER_LOFT_OPEN_SPOTS: readonly OpenSpot[] = [
    { kind: "JAM", position: { gx: 2.8, gy: 3.4, gz: 0.95 } },
    { kind: "SULK", position: { gx: 0.85, gy: 1.55, gz: 0.35 } },
    { kind: "SULK", position: { gx: 6.9, gy: 0.95, gz: 0.35 } },
    { kind: "FRONT", position: { gx: 6.2, gy: 6.2, gz: 1.25 }, lookAt: { yaw: 0, pitch: 0 } },
    { kind: "ROAM", position: { gx: 2.6, gy: 2.5, gz: 0.95 } },
    { kind: "ROAM", position: { gx: 5.2, gy: 2.8, gz: 1.55 } },
    { kind: "ROAM", position: { gx: 4.0, gy: 3.5, gz: 1.85 } },
    { kind: "ROAM", position: { gx: 2.8, gy: 5.4, gz: 1.05 } },
    { kind: "ROAM", position: { gx: 5.5, gy: 5.2, gz: 1.35 } },
];

const drawCyberLoftShell: HabitatShellDrawFn = (
    ctx: CanvasRenderingContext2D,
    geo: IsoRoomGeometry,
    theme: HabitatThemePalette,
): void => {
    const { c00, cW0, c0D, cGlassR, cGlassL, t00, tW0, t0D, gridW, gridD, wallH, zoom, project } = geo;

    // 1. Left & Right Interior Architectural Walls
    const leftWallGrad = ctx.createLinearGradient(t00.x, t00.y, cW0.x, cW0.y);
    leftWallGrad.addColorStop(0, "#151f33");
    leftWallGrad.addColorStop(0.55, theme.backWallTop);
    leftWallGrad.addColorStop(1, theme.backWallBottom);
    ctx.fillStyle = leftWallGrad;
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y);
    ctx.lineTo(tW0.x, tW0.y);
    ctx.lineTo(cW0.x, cW0.y);
    ctx.lineTo(c00.x, c00.y);
    ctx.closePath();
    ctx.fill();

    const rightWallGrad = ctx.createLinearGradient(t00.x, t00.y, c0D.x, c0D.y);
    rightWallGrad.addColorStop(0, "#11192b");
    rightWallGrad.addColorStop(0.6, theme.sideWallFill);
    rightWallGrad.addColorStop(1, theme.backWallBottom);
    ctx.fillStyle = rightWallGrad;
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y);
    ctx.lineTo(t0D.x, t0D.y);
    ctx.lineTo(c0D.x, c0D.y);
    ctx.lineTo(c00.x, c00.y);
    ctx.closePath();
    ctx.fill();

    // 2. Wall Structural Panel Seams & Highlights
    ctx.lineWidth = 1.4;
    for (let gx = 2; gx < gridW; gx += 2) {
        const a = project(gx, 0, wallH);
        const b = project(gx, 0, 0);
        ctx.strokeStyle = "rgba(8, 13, 24, 0.72)";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = "rgba(75, 108, 168, 0.14)";
        ctx.beginPath();
        ctx.moveTo(a.x + 1.5, a.y + 0.75);
        ctx.lineTo(b.x + 1.5, b.y + 0.75);
        ctx.stroke();
    }

    for (let gy = 2; gy < gridD; gy += 2) {
        const a = project(0, gy, wallH);
        const b = project(0, gy, 0);
        ctx.strokeStyle = "rgba(8, 13, 24, 0.72)";
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = "rgba(75, 108, 168, 0.12)";
        ctx.beginPath();
        ctx.moveTo(a.x - 1.5, a.y + 0.75);
        ctx.lineTo(b.x - 1.5, b.y + 0.75);
        ctx.stroke();
    }

    // Horizontal architectural wall datum lines
    for (const datumZ of [1.15, wallH - 0.55]) {
        const lA = project(0, 0, datumZ);
        const lB = project(gridW, 0, datumZ);
        const rB = project(0, gridD, datumZ);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.12)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(lB.x, lB.y);
        ctx.lineTo(lA.x, lA.y);
        ctx.lineTo(rB.x, rB.y);
        ctx.stroke();
    }

    // 3. Industrial Wall Pipe Run in Back Corner
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const [offsetZ, pipeColor, width] of [
        [0.24, "#25344f", 4.5 * zoom],
        [0.38, "#1b273d", 3.2 * zoom],
    ] as const) {
        const pL = project(0.95, 0.02, wallH - offsetZ);
        const pCorner = project(0.02, 0.02, wallH - offsetZ);
        const pR = project(0.02, 1.35, wallH - offsetZ);
        const pDrop = project(0.02, 1.35, wallH - 1.35);

        ctx.strokeStyle = pipeColor;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(pL.x, pL.y);
        ctx.lineTo(pCorner.x, pCorner.y);
        ctx.lineTo(pR.x, pR.y);
        ctx.lineTo(pDrop.x, pDrop.y);
        ctx.stroke();
    }
    ctx.restore();

    // 4. Floor Polygon with Beveled Tile Grout & Circuit Traces
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(c00.x, c00.y);
    ctx.lineTo(cW0.x, cW0.y);
    ctx.lineTo(cGlassR.x, cGlassR.y);
    ctx.lineTo(cGlassL.x, cGlassL.y);
    ctx.lineTo(c0D.x, c0D.y);
    ctx.closePath();

    const floorGrad = ctx.createRadialGradient(
        (c00.x + cGlassL.x) * 0.5,
        (c00.y + cGlassL.y) * 0.5,
        24 * zoom,
        (c00.x + cGlassL.x) * 0.5,
        (c00.y + cGlassL.y) * 0.5,
        290 * zoom,
    );
    floorGrad.addColorStop(0, "#152038");
    floorGrad.addColorStop(0.65, theme.floorTop);
    floorGrad.addColorStop(1, theme.floorBottom);
    ctx.fillStyle = floorGrad;
    ctx.fill();
    ctx.clip();

    for (let gx = 1; gx < gridW; gx++) {
        const a = project(gx, 0, 0);
        const b = project(gx, gridD, 0);
        ctx.strokeStyle = "rgba(6, 10, 19, 0.72)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = "rgba(86, 134, 214, 0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x + 1.2, a.y + 0.6);
        ctx.lineTo(b.x + 1.2, b.y + 0.6);
        ctx.stroke();
    }
    for (let gy = 1; gy < gridD; gy++) {
        const a = project(0, gy, 0);
        const b = project(gridW, gy, 0);
        ctx.strokeStyle = "rgba(6, 10, 19, 0.72)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = "rgba(86, 134, 214, 0.12)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(a.x - 1.2, a.y + 0.6);
        ctx.lineTo(b.x - 1.2, b.y + 0.6);
        ctx.stroke();
    }

    const tr1 = project(gridW - 0.65, 1.4, 0);
    const tr2 = project(gridW - 0.65, gridD - 2.1, 0);
    const tr3 = project(gridW - 1.35, gridD - 1.4, 0);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.24)";
    ctx.lineWidth = 1.6 * zoom;
    ctx.beginPath();
    ctx.moveTo(tr1.x, tr1.y);
    ctx.lineTo(tr2.x, tr2.y);
    ctx.lineTo(tr3.x, tr3.y);
    ctx.stroke();
    ctx.restore();

    // 5. Mitered Top & Side Cutaway Wall Bevels + Floor Slabs
    const wallThick = 11 * zoom;
    const slabDepth = 15 * zoom;

    // Outer mitered wall vertices aligned to the 2:1 isometric axes
    const o0D = { x: t0D.x - wallThick, y: t0D.y - wallThick * 0.5 };
    const o00 = { x: t00.x, y: t00.y - wallThick };
    const oW0 = { x: tW0.x + wallThick, y: tW0.y - wallThick * 0.5 };
    const b0D = { x: c0D.x - wallThick, y: c0D.y - wallThick * 0.5 };
    const bW0 = { x: cW0.x + wallThick, y: cW0.y - wallThick * 0.5 };

    // Left Wall Top Bevel Cap (t0D -> t00 -> o00 -> o0D)
    ctx.fillStyle = "#1f2e4a";
    ctx.beginPath();
    ctx.moveTo(t0D.x, t0D.y);
    ctx.lineTo(t00.x, t00.y);
    ctx.lineTo(o00.x, o00.y);
    ctx.lineTo(o0D.x, o0D.y);
    ctx.closePath();
    ctx.fill();

    // Right Wall Top Bevel Cap (t00 -> tW0 -> oW0 -> o00)
    ctx.fillStyle = "#243554";
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y);
    ctx.lineTo(tW0.x, tW0.y);
    ctx.lineTo(oW0.x, oW0.y);
    ctx.lineTo(o00.x, o00.y);
    ctx.closePath();
    ctx.fill();

    // Left Side Vertical Cutaway Face (o0D -> t0D -> c0D -> b0D)
    ctx.fillStyle = "#162238";
    ctx.beginPath();
    ctx.moveTo(o0D.x, o0D.y);
    ctx.lineTo(t0D.x, t0D.y);
    ctx.lineTo(c0D.x, c0D.y);
    ctx.lineTo(b0D.x, b0D.y);
    ctx.closePath();
    ctx.fill();

    // Right Side Vertical Cutaway Face (tW0 -> oW0 -> bW0 -> cW0)
    ctx.fillStyle = "#111b2e";
    ctx.beginPath();
    ctx.moveTo(tW0.x, tW0.y);
    ctx.lineTo(oW0.x, oW0.y);
    ctx.lineTo(bW0.x, bW0.y);
    ctx.lineTo(cW0.x, cW0.y);
    ctx.closePath();
    ctx.fill();

    // Cutaway Floor Side Slabs (joining seamlessly to b0D and bW0)
    ctx.fillStyle = "#0e1628";
    ctx.beginPath();
    ctx.moveTo(b0D.x, b0D.y);
    ctx.lineTo(c0D.x, c0D.y);
    ctx.lineTo(cGlassL.x, cGlassL.y);
    ctx.lineTo(cGlassL.x, cGlassL.y + slabDepth);
    ctx.lineTo(b0D.x, b0D.y + slabDepth);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#121c33";
    ctx.beginPath();
    ctx.moveTo(cGlassL.x, cGlassL.y);
    ctx.lineTo(cGlassR.x, cGlassR.y);
    ctx.lineTo(cGlassR.x, cGlassR.y + slabDepth);
    ctx.lineTo(cGlassL.x, cGlassL.y + slabDepth);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#0b1221";
    ctx.beginPath();
    ctx.moveTo(cGlassR.x, cGlassR.y);
    ctx.lineTo(cW0.x, cW0.y);
    ctx.lineTo(bW0.x, bW0.y);
    ctx.lineTo(bW0.x, bW0.y + slabDepth);
    ctx.lineTo(cGlassR.x, cGlassR.y + slabDepth);
    ctx.closePath();
    ctx.fill();

    // Crisp Architectural Edge Lines Along Top & Side Cutaway Bevels
    ctx.strokeStyle = "#314770";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(o0D.x, o0D.y);
    ctx.lineTo(o00.x, o00.y);
    ctx.lineTo(oW0.x, oW0.y);
    ctx.moveTo(t0D.x, t0D.y);
    ctx.lineTo(t00.x, t00.y);
    ctx.lineTo(tW0.x, tW0.y);
    ctx.moveTo(t00.x, t00.y);
    ctx.lineTo(o00.x, o00.y);
    ctx.moveTo(o0D.x, o0D.y);
    ctx.lineTo(b0D.x, b0D.y);
    ctx.moveTo(oW0.x, oW0.y);
    ctx.lineTo(bW0.x, bW0.y);
    ctx.stroke();

    // 6. Interior Corner Seam, Baseboards & Dual-Tone Neon Floor Rim
    ctx.strokeStyle = theme.seamStroke;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(t00.x, t00.y);
    ctx.lineTo(c00.x, c00.y);
    ctx.stroke();

    ctx.strokeStyle = theme.baseboardStroke;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c0D.x, c0D.y);
    ctx.lineTo(c00.x, c00.y);
    ctx.lineTo(cW0.x, cW0.y);
    ctx.stroke();

    const rimGrad = ctx.createLinearGradient(b0D.x, b0D.y, bW0.x, bW0.y);
    rimGrad.addColorStop(0, PROP_PALETTE.CYAN);
    rimGrad.addColorStop(0.55, PROP_PALETTE.CYAN);
    rimGrad.addColorStop(1, PROP_PALETTE.PINK);

    ctx.save();
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 2.2 * zoom;
    ctx.shadowColor = PROP_PALETTE.CYAN;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(b0D.x, b0D.y);
    ctx.lineTo(c0D.x, c0D.y);
    ctx.lineTo(cGlassL.x, cGlassL.y);
    ctx.lineTo(cGlassR.x, cGlassR.y);
    ctx.lineTo(cW0.x, cW0.y);
    ctx.lineTo(bW0.x, bW0.y);
    ctx.stroke();
    ctx.restore();
};

export function createCyberLoftHabitat(): HabitatDefinition {

    const props: HabitatProp[] = [
        // Floor circuit rug (renders beneath all props & pets)
        new CircuitRugProp({ gx: 4.2, gy: 4.8, gz: 0 }),
        new CyberServerRackProp({ gx: 0.55, gy: 0.55, gz: 0 }),
        // Left back wall (gy = 0)
        new WindowProp({ gx: 4.35, gy: 0.04, gz: 2.08 }),
        new WallNeonBarProp({ gx: 4.35, gy: 0.04, gz: 3.72 }, "LEFT", PROP_PALETTE.CYAN),
        new WallNeonBarProp({ gx: 0.04, gy: 4.1, gz: 3.55 }, "RIGHT", PROP_PALETTE.PINK),
        new WallDiagnosticScreenProp({ gx: 0.04, gy: 3.9, gz: 1.85 }, "RIGHT"),
        new BedProp({ gx: 1.35, gy: 0.65, gz: 0 }),
        // Right back wall (gx = 0)
        new SpeakersProp({ gx: 0.35, gy: 2.4, gz: 0 }),
        new ArcadeProp({ gx: 0.55, gy: 5.4, gz: 0 }),
        // Interior & corner floor props
        new ChargerProp({ gx: 7.15, gy: 0.75, gz: 0 }),
        new CyberPlanterProp({ gx: 7, gy: 3, gz: 0 }),
        new HoloTerminalProp({ gx: 4.2, gy: 4.8, gz: 0, scale: 0.88 }),
    ];

    return {
        id: "cyber-loft",
        theme: CYBER_LOFT_THEME,
        props,
        layout: new HabitatLayout(props, CYBER_LOFT_OPEN_SPOTS),
        drawShell: drawCyberLoftShell,
    };
}
