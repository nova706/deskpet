import "./simulator/device.css";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type HardwareHAL } from "./core/contracts/HardwareHAL";
import { PetEngine } from "./core/PetEngine";
import { OrbBotCartridge } from "./pets/orb-bot/OrbBotCartridge";
import { BrowserHal } from "./simulator/BrowserHal";
import { DevLabPanel } from "./simulator/DevLabPanel";
import { MobileDeviceHal } from "./simulator/MobileDeviceHal";

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Canvas 2D context unavailable");

function syncCanvasResolution(): number {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const targetW = Math.round(DISPLAY_WIDTH * dpr);
    const targetH = Math.round(DISPLAY_HEIGHT * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }
    return dpr;
}

syncCanvasResolution();
window.addEventListener("resize", syncCanvasResolution);

const pwrBtn = document.querySelector<HTMLButtonElement>("#btn-pwr")!;
const bootBtn = document.querySelector<HTMLButtonElement>("#btn-boot")!;
const labRoot = document.querySelector<HTMLElement>("#lab")!;
const bezel = document.querySelector<HTMLElement>(".bezel")!;

const cartridge = new OrbBotCartridge();
const engine = new PetEngine(cartridge.tuning, cartridge.createGames());
const renderer = cartridge.createRenderer();

const isDevMode = new URLSearchParams(window.location.search).get("dev") === "1";

let activeHal: HardwareHAL;
let lab: DevLabPanel | null = null;
let timeScale = 1;

if (isDevMode) {
    const browserHal = new BrowserHal();
    browserHal.bindCanvasAndKeys(canvas, pwrBtn, bootBtn);
    activeHal = browserHal;
    lab = new DevLabPanel(labRoot, browserHal, engine);
} else {
    document.body.classList.add("phone-mode");

    const mobileHal = new MobileDeviceHal();
    mobileHal.bindCanvas(canvas, bootBtn);
    activeHal = mobileHal;

    const overlay = document.createElement("button");
    overlay.type = "button";
    overlay.className = "sensor-overlay";
    overlay.innerHTML = `
    <strong>TAP TO WAKE</strong>
    <span>Enables motion &amp; sound sensors</span>
  `;
    overlay.addEventListener("click", async () => {
        await mobileHal.requestPermissions();
        overlay.remove();
    });
    bezel.appendChild(overlay);
}

let lastWall = performance.now();

function frame(wall: number): void {
    const realDtMs = Math.min(50, wall - lastWall);
    lastWall = wall;

    if (activeHal instanceof BrowserHal) {
        timeScale = activeHal.timeScale;
    }

    const scaledDtMs = realDtMs * timeScale;
    const snapshot = engine.tick(scaledDtMs, activeHal);

    const dpr = syncCanvasResolution();
    ctx!.save();
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderer.update(scaledDtMs / 1000, snapshot);
    renderer.render(ctx!, DISPLAY_WIDTH, DISPLAY_HEIGHT, snapshot);
    ctx!.restore();

    lab?.update(snapshot);

    requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
