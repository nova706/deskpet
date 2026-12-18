import "./platform/device.css";
import { registerSW } from "virtual:pwa-register";
import { OrbBotCartridge } from "./content/pets/orb-bot/OrbBotCartridge";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type HardwareHAL } from "./contracts/HardwareHAL";
import { PetEngine } from "./engine/PetEngine";
import { BrowserHal } from "./platform/BrowserHal";
import { DevLabPanel } from "./platform/DevLabPanel";
import { MobileDeviceHal } from "./platform/MobileDeviceHal";
import { WakeLockManager } from "./platform/WakeLockManager";
import { HabitatEditorCanvasUI } from "./scene/HabitatEditorCanvasUI";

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
    overlay.innerHTML = [
        `<button type="button" class="sensor-wake-btn"><strong>TAP TO WAKE</strong><span>Enables motion sensors</span></button>`,
        `<button type="button" class="sensor-mic-btn">Wake with mic (may pause music)</button>`,
    ].join("");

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
const cartridge = new OrbBotCartridge(activeHal.storage);
const engine = new PetEngine(
    cartridge.tuning,
    cartridge.createGames(),
    cartridge.createActivities(),
    cartridge.createViewport(),
    activeHal.storage,
);
const renderer = cartridge.createRenderer();
const studio = cartridge.getStudioBridge();
const editorUI = new HabitatEditorCanvasUI(studio.editor, studio.catalog);

studio.editor.setFocusHandler((prop) => {
    const sz = prop.getEffectiveSize();
    const center = prop.getWorldCenter();
    engine.getHabitatController().focusWorldPoint({
        x: center.x,
        y: center.y,
        z: prop.position.z + sz.z * 0.45,
    });
});

const lab = activeHal instanceof BrowserHal
    ? new DevLabPanel(document.querySelector<HTMLElement>("#lab")!, activeHal, engine, renderer, studio)
    : null;

window.addEventListener("pagehide", () => {
    engine.saveNow();
    studio.editor.saveLayout();
});
syncCanvasResolution();

let lastWall = performance.now();
let prevTouchDown = false;
let elapsedSec = 0;
let blockEngineTouch = false;
let inMiniGame = false;

// Intercept touch input before PetEngine when Showcase, Edit Mode, or Editor UI buttons are active
const routedHal: HardwareHAL = {
    ...activeHal,
    storage: activeHal.storage,
    now: () => activeHal.now(),
    getBattery: () => activeHal.getBattery(),
    isCharging: () => activeHal.isCharging(),
    getAudioBands: activeHal.getAudioBands ? () => activeHal.getAudioBands!() : undefined,
    getNoiseLevel: () => activeHal.getNoiseLevel(),
    isMusicDetected: () => activeHal.isMusicDetected(),
    pollImu: () => activeHal.pollImu(),
    pollButtons: () => activeHal.pollButtons(),
    pollTouch: () => {
        const raw = activeHal.pollTouch();
        if (blockEngineTouch) {
            return { ...raw, down: false, fingerCount: 0 };
        }
        return raw;
    },
};

function frame(wall: number): void {
    const realDtMs = Math.min(50, wall - lastWall);
    lastWall = wall;

    const timeScale = activeHal instanceof BrowserHal ? activeHal.timeScale : 1;
    const scaledDtMs = realDtMs * timeScale;
    const dtSec = scaledDtMs / 1000;
    elapsedSec += dtSec;

    const rawTouch = activeHal.pollTouch();
    const justPressed = rawTouch.down && !prevTouchDown;
    const justReleased = !rawTouch.down && prevTouchDown;
    prevTouchDown = rawTouch.down;

    let uiConsumed = false;
    if (!studio.showcase.isActive() && !inMiniGame) {
        uiConsumed = editorUI.handlePointer(
            rawTouch.x,
            rawTouch.y,
            rawTouch.down,
            justPressed,
            justReleased,
            DISPLAY_WIDTH,
            DISPLAY_HEIGHT,
        );
    }

    blockEngineTouch = studio.showcase.isActive() || studio.editor.isActive() || uiConsumed;

    const viewport = engine.getHabitatController();
    viewport.setEditMode(studio.editor.isActive());

    const snapshot = engine.tick(scaledDtMs, routedHal);
    inMiniGame = snapshot.activeGame !== null;

    if (studio.showcase.isActive()) {
        studio.showcase.update(dtSec);
        if (justPressed) studio.showcase.tapCurrent();
    } else if (!inMiniGame && !uiConsumed && studio.editor.isActive()) {
        studio.editor.handlePointer(
            rawTouch.x,
            rawTouch.y,
            rawTouch.down,
            justPressed,
            justReleased,
            snapshot.habitat,
            dtSec,
            viewport,
        );
    }

    const { scale, offsetX, offsetY } = syncCanvasResolution();
    ctx!.save();
    ctx!.fillStyle = "#050811";
    ctx!.fillRect(0, 0, canvas.width, canvas.height);
    ctx!.setTransform(scale, 0, 0, scale, offsetX, offsetY);

    ctx!.beginPath();
    ctx!.rect(0, 0, DISPLAY_WIDTH, DISPLAY_HEIGHT);
    ctx!.clip();

    if (studio.showcase.isActive()) {
        showcaseRender(snapshot);
    } else {
        renderer.update(dtSec, snapshot, viewport);
        renderer.render(ctx!, DISPLAY_WIDTH, DISPLAY_HEIGHT, snapshot);
        if (!inMiniGame) {
            if (studio.editor.isActive()) {
                studio.editor.renderOverlay(ctx!, DISPLAY_WIDTH, DISPLAY_HEIGHT, snapshot.habitat);
            }
            editorUI.draw(ctx!, DISPLAY_WIDTH, DISPLAY_HEIGHT, elapsedSec);
        }
    }

    ctx!.restore();
    lab?.update(snapshot);
    requestAnimationFrame(frame);
}

function showcaseRender(snapshot: ReturnType<PetEngine["tick"]>): void {
    studio.showcase.render(ctx!, DISPLAY_WIDTH, DISPLAY_HEIGHT, snapshot);
}

requestAnimationFrame(frame);
