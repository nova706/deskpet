import "./emulator/device.css";
import { Animator } from "./animation/animator";
import { Director } from "./core/director";
import { EmotionMachine } from "./core/gameMachine";
import type { PetEvent } from "./core/events";
import { triggerForEvent, type TriggerSource } from "./core/triggers";
import { bindDevice, mountLab } from "./emulator/ui";
import { createGames } from "./games/registry";
import { BrowserHal } from "./hardware/browserHal";
import { personalityById, type PersonalityPack } from "./personality";
import { CanvasFaceRenderer } from "./render/canvasRenderer";
import { combineScenes } from "./render/scene";

const canvas = document.querySelector<HTMLCanvasElement>("#screen")!;
const ctx = canvas.getContext("2d");
if (!ctx) throw new Error("Canvas 2D unavailable");

const hal = new BrowserHal();
const gameMachine = new EmotionMachine();
const animator = new Animator();
const games = createGames();
const director = new Director(animator, games);
const renderer = new CanvasFaceRenderer(ctx);
let pack: PersonalityPack = personalityById("dasai");

let lastCharge = hal.isCharging();
let lastBattery = hal.getBattery();
let lastNoise = hal.getNoiseLevel();
let lastNudge = false;
let prevTouch = false;
let simTime = 0;
let lastWall = performance.now();

bindDevice(
  canvas,
  document.querySelector("#btn-pwr")!,
  document.querySelector("#btn-boot")!,
  hal,
);

const lab = mountLab(document.querySelector("#lab")!, hal, {
  onPersonality(id) {
    pack = personalityById(id);
  },
  onBaseState(id) {
    animator.selectBaseState(id);
  },
  onLabLock(locked) {
    gameMachine.labLocked = locked;
    director.suppressEmotes = locked;
  },
  onStat(key, value) {
    gameMachine.labLocked = true;
    director.suppressEmotes = true;
    const lock = document.querySelector<HTMLInputElement>("#lablock");
    if (lock) lock.checked = true;
    gameMachine.setStats({ [key]: value });
  },
  onTrigger(trigger) {
    if (!gameMachine.trigger(trigger, "user")) return;
    const emote = pack.triggerEmotes?.[trigger];
    if (emote) animator.play({ id: emote });
  },
  onForceEmote(id) {
    animator.play({ id });
  },
  onBoop() {
    director.toggleGame("boopSpark");
    animator.play({ id: "look", lookY: -0.2 });
  },
  onNudge() {
    animator.play({
      id: "look",
      lookX: (Math.random() * 2 - 1) * 0.6,
      lookY: (Math.random() * 0.4 - 0.1),
    });
  },
});

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.key === "p" || e.key === "P") hal.setPwr(true);
  if (e.key === "b" || e.key === "B") hal.setBoot(true);
  if (e.key === "s" || e.key === "S") hal.shake();
  if (e.key === "n" || e.key === "N") {
    hal.nudge();
    animator.play({ id: "look", lookX: 0.55 });
  }
});
window.addEventListener("keyup", (e) => {
  if (e.key === "p" || e.key === "P") hal.setPwr(false);
  if (e.key === "b" || e.key === "B") hal.setBoot(false);
});

function frame(wall: number): void {
  const realDt = Math.min(0.05, (wall - lastWall) / 1000);
  lastWall = wall;
  const dt = realDt * hal.state.timeScale;
  simTime += dt;
  const now = hal.now();

  const buttons = hal.pollButtons();
  const touch = hal.pollTouch();
  const imu = hal.pollImu();
  const charging = hal.isCharging();
  const battery = hal.getBattery();
  const noiseLevel = hal.getNoiseLevel();

  const events: PetEvent[] = [];
  if (buttons.pwrPressed) events.push({ kind: "pwr", at: now });
  if (buttons.bootPressed) events.push({ kind: "boot", at: now });
  if (imu.shaken) events.push({ kind: "shake", at: now, magnitude: 1 });
  if (imu.nudged && !lastNudge && !imu.shaken) {
    events.push({ kind: "tilt", at: now, x: imu.tiltX, y: imu.tiltY });
  }
  lastNudge = imu.nudged;
  if (charging !== lastCharge) {
    events.push({ kind: charging ? "chargeStart" : "chargeStop", at: now });
    lastCharge = charging;
  }
  if (battery < 0.15 && lastBattery >= 0.15) {
    events.push({ kind: "lowBattery", at: now });
  }
  lastBattery = battery;
  if (noiseLevel >= 0.75 && lastNoise < 0.75) {
    events.push({ kind: "loudNoise", at: now, magnitude: noiseLevel });
  }
  lastNoise = noiseLevel;

  if (touch.down && !prevTouch) {
    events.push({ kind: "touch", at: now, x: touch.x, y: touch.y });
    const game = director.activeGame();
    if (game) {
      events.push(...game.onTouch({ x: touch.x, y: touch.y }));
    }
  }
  if (!touch.down && prevTouch) events.push({ kind: "touchUp", at: now });
  prevTouch = touch.down;
  applyEventTriggers(events, gameMachine);
  gameMachine.tick(dt * 1000, { battery, charging });
  let state = gameMachine.state();

  const { gameEvents } = director.tick(dt, state, pack, events, now);
  applyEventTriggers(gameEvents, gameMachine);
  gameMachine.tick(0);
  state = gameMachine.state();

  const pose = animator.tick(dt, state, pack, imu.tiltX, imu.tiltY, simTime);
  const game = director.activeGame();
    const personalityScene = pack.render.buildScene(pose, pack.style);
    const gameScene = game?.scene() ?? null;
    renderer.draw(combineScenes(personalityScene, gameScene));

  lab.render(
    state,
    pack,
    game ? game.label : "off",
    gameMachine.availableTriggers("user"),
  );
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

function applyEventTriggers(events: PetEvent[], machine: EmotionMachine): void {
  for (const event of events) {
    const trigger = triggerForEvent(event.kind);
    if (!trigger) continue;
    const source: TriggerSource =
      event.kind === "gameHit" || event.kind === "gameMiss" ? "game" : "device";
    machine.trigger(trigger, source);
  }
}
