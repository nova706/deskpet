import "./platform/device.css";
import { registerSW } from "virtual:pwa-register";
import { OrbBotCartridge } from "./content/pets/orb-bot/OrbBotCartridge";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type HardwareHAL } from "./contracts/HardwareHAL";
import { PetEngine } from "./engine/PetEngine";
import { BrowserHal } from "./platform/BrowserHal";
import { DevLabPanel } from "./platform/DevLabPanel";
import { MobileDeviceHal } from "./platform/MobileDeviceHal";
import { WakeLockManager } from "./platform/WakeLockManager";

if ("serviceWorker" in navigator) {
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!refreshing) {
            refreshing = true;
            window.location.reload();
        }
    });
}

registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
        if (!registration) return;
        document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") {
                void registration.update();
            }
        });
    },
});

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Canvas 2D context unavailable");

interface CanvasTransform {
    scale: number;
    offsetX: number;
    offsetY: number;
}

function syncCanvasResolution(): CanvasTransform {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = rect.width > 0 ? rect.width : DISPLAY_WIDTH;
    const cssH = rect.height > 0 ? rect.height : DISPLAY_HEIGHT;
    const targetW = Math.max(1, Math.round(cssW * dpr));
    const targetH = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }

    // Lock strict 368x448 ESP32 portrait aspect ratio without stretching
    const scale = Math.min(targetW / DISPLAY_WIDTH, targetH / DISPLAY_HEIGHT);
    const offsetX = (targetW - DISPLAY_WIDTH * scale) * 0.5;
    const offsetY = (targetH - DISPLAY_HEIGHT * scale) * 0.5;

    return { scale, offsetX, offsetY };
}

window.addEventListener("resize", syncCanvasResolution);
window.visualViewport?.addEventListener("resize", syncCanvasResolution);

const isDevMode = new URLSearchParams(window.location.search).get("dev") === "1";

function createPlatformHal(): HardwareHAL {
    if (isDevMode) {
        const pwrBtn = document.querySelector<HTMLButtonElement>("#btn-pwr")!;
        const bootBtn = document.querySelector<HTMLButtonElement>("#btn-boot")!;
        const browserHal = new BrowserHal();
        browserHal.bindCanvasAndKeys(canvas, pwrBtn, bootBtn);
        return browserHal;
    }

    document.body.classList.add("phone-mode");
    const bezel = document.querySelector<HTMLElement>(".bezel")!;
    const mobileHal = new MobileDeviceHal();
    mobileHal.bindCanvas(canvas);

    const overlay = document.createElement("div");
    overlay.className = "sensor-overlay";
    overlay.innerHTML = `
    <button type="button" class="sensor-wake-btn">
      <strong>TAP TO WAKE</strong>
      <span>Enables motion sensors</span>
    </button>
    <button type="button" class="sensor-mic-btn">
      Wake with mic (may pause music)
    </button>
  `;
    const wakeLock = new WakeLockManager();
    wakeLock.bindVisibilityReacquire();

    const wake = async (enableMic: boolean): Promise<void> => {
        await mobileHal.requestPermissions({ enableMic });
        await wakeLock.enable();
        overlay.remove();
    };
    overlay.querySelector(".sensor-wake-btn")!.addEventListener("click", () => wake(false));
    overlay.querySelector(".sensor-mic-btn")!.addEventListener("click", () => wake(true));
    bezel.appendChild(overlay);

    return mobileHal;
}

const activeHal = createPlatformHal();
const cartridge = new OrbBotCartridge();
const engine = new PetEngine(
    cartridge.tuning,
    cartridge.createGames(),
    cartridge.createActivities?.() ?? [],
    cartridge.createViewport(),
    activeHal.storage,
);
const renderer = cartridge.createRenderer();
const lab = activeHal instanceof BrowserHal
    ? new DevLabPanel(document.querySelector<HTMLElement>("#lab")!, activeHal, engine, renderer)
    : null;

window.addEventListener("pagehide", () => engine.saveNow());
syncCanvasResolution();

let lastWall = performance.now();

function frame(wall: number): void {
    const realDtMs = Math.min(50, wall - lastWall);
    lastWall = wall;

    const timeScale = activeHal instanceof BrowserHal ? activeHal.timeScale : 1;
    const scaledDtMs = realDtMs * timeScale;
    const snapshot = engine.tick(scaledDtMs, activeHal);

    const { scale, offsetX, offsetY } = syncCanvasResolution();
    ctx!.save();
    ctx!.fillStyle = "#050811";
    ctx!.fillRect(0, 0, canvas.width, canvas.height);
    ctx!.setTransform(scale, 0, 0, scale, offsetX, offsetY);

    // Clip strictly to the 368x448 ESP32 display bounds
    ctx!.beginPath();
    ctx!.rect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);
    ctx!.clip();

    renderer.update(scaledDtMs / 1000, snapshot, engine.getHabitatController());
    renderer.render(ctx!, DISPLAY_WIDTH, DISPLAY_HEIGHT, snapshot);
    ctx!.restore();

    lab?.update(snapshot);

    requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
