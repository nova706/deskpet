import { NEED_KEYS, type EmoteId, type MoodSnapshot, type Needs } from "../core/types";
import type { BrowserHal } from "../hardware/browserHal";
import { personalities, type PersonalityPack } from "../personality";

export interface LabHooks {
  onPersonality(id: string): void;
  onBaseState(id: string | null): void;
  onLabLock(locked: boolean): void;
  onNeed(key: keyof Needs, value: number): void;
  onForceEmote(id: string): void;
  onBoop(): void;
  onNudge(): void;
}

const EMOTES: EmoteId[] = [
  "look",
  "happyCrescents",
  "hearts",
  "sleepy",
  "startled",
  "lowBattery",
  "charged",
  "annoyed",
];

export function mountLab(root: HTMLElement, hal: BrowserHal, hooks: LabHooks): {
  render(mood: MoodSnapshot, pack: PersonalityPack, gameLabel: string): void;
} {
  root.innerHTML = `
    <h2>Hardware</h2>
    <div class="row"><label>Battery <span id="bat-v"></span></label><input id="battery" type="range" min="0" max="100" value="${Math.round(hal.state.battery * 100)}" /></div>
    <label class="check"><input id="charging" type="checkbox" ${hal.state.charging ? "checked" : ""} /> Charging</label>
    <div class="row"><label>Time scale</label><input id="timescale" type="range" min="1" max="20" step="1" value="${hal.state.timeScale}" /></div>
    <div class="row"><label>Tilt X</label><input id="tiltx" type="range" min="-100" max="100" value="0" /></div>
    <div class="row"><label>Tilt Y</label><input id="tilty" type="range" min="-100" max="100" value="0" /></div>
    <div class="row">
      <button type="button" id="shake">Shake IMU</button>
      <button type="button" id="nudge">Nudge</button>
    </div>
    <h2>Personality</h2>
    <div class="row">
      <select id="persona">${personalities.map((p) => `<option value="${p.id}">${p.label}</option>`).join("")}</select>
      <button type="button" id="boop">Boop spark</button>
    </div>
    <div class="row">
      <label>Base state</label>
      <button type="button" id="base-prev" aria-label="Previous base state">‹</button>
      <select id="base-state"><option value="">Mood driven</option></select>
      <button type="button" id="base-next" aria-label="Next base state">›</button>
    </div>
    <div class="row">
      <label>Force emote</label>
      <select id="emote"><option value="">—</option></select>
    </div>
    <h2>Mood</h2>
    <div class="row"><span>Now</span><span class="mood" id="mood-id">idle</span></div>
    <div class="row"><span>Game</span><span id="game-label">off</span></div>
    <label class="check"><input id="lablock" type="checkbox" /> Lab-lock needs (idle only, no emotes)</label>
    <div class="bars" id="bars"></div>
  `;

  const bars = root.querySelector("#bars")!;
  for (const key of NEED_KEYS) {
    const row = document.createElement("div");
    row.className = "bar";
    row.innerHTML = `<span>${key}</span><div class="track"><div class="fill" data-k="${key}"></div></div><input data-need="${key}" type="range" min="0" max="100" value="50" />`;
    bars.appendChild(row);
  }

  const $ = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const baseSelect = $("#base-state") as HTMLSelectElement;
  const emoteSelect = $("#emote") as HTMLSelectElement;
  let displayedPackId = "";

  const setOptions = (
    select: HTMLSelectElement,
    placeholder: string,
    options: Array<{ id: string; label: string }>,
  ) => {
    select.replaceChildren(new Option(placeholder, ""));
    for (const option of options) {
      const element = new Option(option.label, option.id);
      select.add(element);
    }
  };

  $("#battery").addEventListener("input", (e) => {
    hal.state.battery = Number((e.target as HTMLInputElement).value) / 100;
  });
  $("#charging").addEventListener("change", (e) => {
    hal.state.charging = (e.target as HTMLInputElement).checked;
  });
  $("#timescale").addEventListener("input", (e) => {
    hal.state.timeScale = Number((e.target as HTMLInputElement).value);
  });
  const applyTilt = () => {
    hal.setTilt(
      Number(($("#tiltx") as HTMLInputElement).value) / 100,
      Number(($("#tilty") as HTMLInputElement).value) / 100,
    );
  };
  $("#tiltx").addEventListener("input", applyTilt);
  $("#tilty").addEventListener("input", applyTilt);
  $("#shake").addEventListener("click", () => hal.shake());
  $("#nudge").addEventListener("click", () => {
    hal.nudge();
    hooks.onNudge();
  });
  $("#persona").addEventListener("change", (e) => {
    hooks.onPersonality((e.target as HTMLSelectElement).value);
    hooks.onBaseState(null);
  });
  baseSelect.addEventListener("change", () => {
    hooks.onBaseState(baseSelect.value || null);
  });
  const cycleBaseState = (direction: number) => {
    const count = baseSelect.options.length - 1;
    if (!count) return;
    const selected = baseSelect.selectedIndex - 1;
    const next = selected < 0
      ? (direction > 0 ? 0 : count - 1)
      : (selected + direction + count) % count;
    baseSelect.selectedIndex = next + 1;
    hooks.onBaseState(baseSelect.value);
  };
  $("#base-prev").addEventListener("click", () => cycleBaseState(-1));
  $("#base-next").addEventListener("click", () => cycleBaseState(1));
  $("#boop").addEventListener("click", () => hooks.onBoop());
  $("#emote").addEventListener("change", (e) => {
    const v = (e.target as HTMLSelectElement).value;
    if (v) hooks.onForceEmote(v);
    emoteSelect.value = "";
  });
  $("#lablock").addEventListener("change", (e) => {
    hooks.onLabLock((e.target as HTMLInputElement).checked);
  });
  root.querySelectorAll<HTMLInputElement>("input[data-need]").forEach((el) => {
    el.addEventListener("input", () => {
      hooks.onNeed(el.dataset.need as keyof Needs, Number(el.value) / 100);
    });
  });

  return {
    render(mood, pack, gameLabel) {
      if (displayedPackId !== pack.id) {
        displayedPackId = pack.id;
        setOptions(baseSelect, "Mood driven", pack.baseStates ?? []);
        setOptions(
          emoteSelect,
          "—",
          pack.emoteStates ?? EMOTES.map((id) => ({ id, label: id })),
        );
      }
      $("#mood-id").textContent = `${mood.id} ${(mood.intensity * 100).toFixed(0)}%`;
      $("#game-label").textContent = gameLabel;
      $("#bat-v").textContent = `${Math.round(hal.state.battery * 100)}%`;
      for (const key of NEED_KEYS) {
        const v = mood.needs[key];
        const fill = root.querySelector<HTMLElement>(`.fill[data-k="${key}"]`);
        const slider = root.querySelector<HTMLInputElement>(`input[data-need="${key}"]`);
        if (fill) fill.style.width = `${v * 100}%`;
        if (slider && document.activeElement !== slider) slider.value = String(Math.round(v * 100));
      }
    },
  };
}

export function bindDevice(
  canvas: HTMLCanvasElement,
  pwr: HTMLButtonElement,
  boot: HTMLButtonElement,
  hal: BrowserHal,
): void {
  const toLocal = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const x = ((ev.clientX - r.left) / r.width) * canvas.width;
    const y = ((ev.clientY - r.top) / r.height) * canvas.height;
    return { x, y };
  };

  canvas.addEventListener("pointerdown", (ev) => {
    canvas.setPointerCapture(ev.pointerId);
    const { x, y } = toLocal(ev);
    hal.setTouch(true, x, y);
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!ev.buttons) return;
    const { x, y } = toLocal(ev);
    hal.setTouch(true, x, y);
  });
  const up = (ev: PointerEvent) => {
    const { x, y } = toLocal(ev);
    hal.setTouch(false, x, y);
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  const hold = (btn: HTMLButtonElement, set: (d: boolean) => void) => {
    btn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      set(true);
    });
    const off = () => set(false);
    btn.addEventListener("pointerup", off);
    btn.addEventListener("pointerleave", off);
  };
  hold(pwr, (d) => hal.setPwr(d));
  hold(boot, (d) => hal.setBoot(d));
}
