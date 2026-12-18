import { CoreActivity, type ActivityId } from "../contracts/Activity";
import { ALL_EMOTIONS, Emotion } from "../contracts/Emotion";
import type { EngineSnapshot } from "../contracts/EngineSnapshot";
import { HabitatStudioBridge } from "../contracts/HabitatStudio";
import type { PersonalityTuning, StatKey } from "../contracts/PersonalityTuning";
import type { PetRenderer } from "../contracts/PetRenderer";
import { Trigger } from "../contracts/Trigger";
import { STAT_KEYS } from "../engine/models/StatVector";
import type { PetEngine } from "../engine/PetEngine";
import type { BrowserHal } from "./BrowserHal";

export class DevLabPanel {
    private readonly emotionEl: HTMLElement;
    private readonly batteryValEl: HTMLElement;
    private readonly timeOfDayValEl: HTMLElement;
    private readonly timeOfDaySlider: HTMLInputElement;
    private readonly pauseCheckbox: HTMLInputElement;
    private readonly emotionSelect: HTMLSelectElement;
    private readonly activityEl: HTMLElement;
    private readonly baseTuning: PersonalityTuning;
    private renderedActivitySignature = "";
    private isLiveTimeOfDay = true;

    constructor(
        private readonly root: HTMLElement,
        private readonly hal: BrowserHal,
        private readonly engine: PetEngine,
        private readonly renderer?: PetRenderer,
        private readonly studio?: HabitatStudioBridge,
    ) {
        this.baseTuning = this.cloneTuning(this.engine.getTuning());
        const t = this.baseTuning;
        const initialInd = Math.round((t.independence ?? 0.5) * 100);
        const initialTau = t.tauSeconds.toFixed(1);
        const initialLowBat = (t.lowBatteryDrainMultiplier ?? 1.0).toFixed(2);
        const now = new Date();
        const initialHour = now.getHours() + now.getMinutes() / 60;

        this.root.innerHTML = `
      <h2>Hardware</h2>
      <div class="row"><label>Battery <span id="bat-v">82%</span></label><input id="battery" type="range" min="0" max="100" value="82" /></div>
      <label class="check"><input id="charging" type="checkbox" /> Charging</label>
      <div class="row">
        <label>Noise <span id="noise-v">0%</span></label>
        <input id="noise" type="range" min="0" max="100" value="0" />
      </div>
      <label class="check"><input id="live-mic" type="checkbox" /> Use live microphone</label>
      <label class="check"><input id="sim-music" type="checkbox" /> Simulate music beat</label>
      <div class="row"><label>Time scale</label><input id="timescale" type="range" min="1" max="20" step="1" value="1" /></div>
      <div class="row"><label>Time of Day <span id="tod-v">Live (${this.formatHour(initialHour)})</span></label><input id="tod-slider" type="range" min="0" max="24" step="0.25" value="${initialHour.toFixed(2)}" /></div>
      <div class="row" style="flex-wrap: wrap; gap: 6px;">
        <button type="button" id="tod-dawn">🌅 Dawn</button>
        <button type="button" id="tod-day">☀️ Day</button>
        <button type="button" id="tod-sunset">🌇 Sunset</button>
        <button type="button" id="tod-night">🌃 Night</button>
        <button type="button" id="tod-live">🕒 Live</button>
      </div>
      <div class="row"><label>Tilt X</label><input id="tiltx" type="range" min="-100" max="100" value="0" /></div>
      <div class="row"><label>Tilt Y</label><input id="tilty" type="range" min="-100" max="100" value="0" /></div>
      <div class="row">
        <button type="button" id="shake">Shake IMU</button>
        <button type="button" id="nudge">Nudge</button>
      </div>
      <h2>Physics Scenarios</h2>
      <div class="row" style="flex-wrap: wrap; gap: 6px;">
        <button type="button" id="sim-turn-l">↰ Car Turn L</button>
        <button type="button" id="sim-turn-r">↱ Car Turn R</button>
        <button type="button" id="sim-brake">🛑 Hard Brake</button>
        <button type="button" id="sim-drop">⬇️ Drop & Crash</button>
      </div>
      <h2>Personality Tuning</h2>
      <div class="row"><label>Independence <span id="ind-v">${initialInd}%</span></label><input id="tune-ind" type="range" min="0" max="100" value="${initialInd}" /></div>
      <div class="row"><label>Mood Tau <span id="tau-v">${initialTau}s</span></label><input id="tune-tau" type="range" min="0.2" max="10" step="0.2" value="${initialTau}" /></div>
      <div class="row"><label>Low-Bat Drain <span id="lowbat-v">${initialLowBat}×</span></label><input id="tune-lowbat" type="range" min="0.5" max="3.0" step="0.1" value="${initialLowBat}" /></div>
      <details style="margin: 6px 0;">
        <summary style="cursor: pointer; font-size: 12px; opacity: 0.85;">Drift, Bias &amp; Trigger Multipliers</summary>
        <div id="tune-drift-list" style="margin-top: 6px;"></div>
        <div class="row" style="margin-top: 8px;">
          <select id="tune-bias-emo" style="flex: 1;">
            ${ALL_EMOTIONS.map((e) => `<option value="${e}">${e}</option>`).join("")}
          </select>
          <span id="tune-bias-v" style="min-width: 36px; text-align: right;">0</span>
        </div>
        <div class="row"><label>Emotion Bias</label><input id="tune-bias-slider" type="range" min="-25" max="25" step="1" value="0" /></div>
        <div class="row" style="margin-top: 6px;">
          <select id="tune-trig-key" style="flex: 1;">
            ${Object.values(Trigger).map((tr) => `<option value="${tr}">${tr}</option>`).join("")}
          </select>
          <span id="tune-trig-v" style="min-width: 36px; text-align: right;">1.0×</span>
        </div>
        <div class="row"><label>Trigger Mult</label><input id="tune-trig-slider" type="range" min="0" max="2.5" step="0.1" value="1" /></div>
      </details>
      <div class="row">
        <button type="button" id="tune-reset" style="width: 100%;">↺ Reset Personality Tuning</button>
      </div>
      <h2>Activity &amp; Mood</h2>
      <div class="row"><span>Activity</span><span class="mood" id="activity-id">NONE</span></div>
      <div class="row" style="flex-wrap: wrap; gap: 6px;" id="activities"></div>
      <div class="row"><span>Active</span><span class="mood" id="emotion-id">CONTENT</span></div>
      <div class="row">
        <button type="button" id="emo-prev" aria-label="Previous emotion">‹</button>
        <select id="emo-select" style="flex: 1;">
          <option value="">Auto (Stat-driven)</option>
          ${ALL_EMOTIONS.map((e) => `<option value="${e}">${e}</option>`).join("")}
        </select>
        <button type="button" id="emo-next" aria-label="Next emotion">›</button>
      </div>
      <label class="check"><input id="lablock" type="checkbox" /> Pause stat drift</label>
      <h2>All Triggers</h2>
      <div class="row" style="flex-wrap: wrap; gap: 6px;" id="triggers"></div>
      <h2>Stats</h2>
      <div class="bars" id="bars"></div>
    `;

        this.emotionEl = this.root.querySelector("#emotion-id")!;
        this.batteryValEl = this.root.querySelector("#bat-v")!;
        this.timeOfDayValEl = this.root.querySelector("#tod-v")!;
        this.timeOfDaySlider = this.root.querySelector("#tod-slider")!;
        this.pauseCheckbox = this.root.querySelector("#lablock")!;
        this.emotionSelect = this.root.querySelector("#emo-select")!;
        this.activityEl = this.root.querySelector("#activity-id")!;

        this.buildStatBars();
        this.buildTriggerButtons();
        this.bindPersonalityTuning();
        this.bindEmotionPreview();
        this.bindHardwareInputs();

        if (this.studio) {
            this.buildShowcaseControls(this.studio);
        }
    }

    update(snapshot: EngineSnapshot): void {
        this.emotionEl.textContent = snapshot.emotion;
        this.batteryValEl.textContent = `${Math.round(this.hal.battery * 100)}%`;
        this.activityEl.textContent = snapshot.activity.label;

        if (this.isLiveTimeOfDay && document.activeElement !== this.timeOfDaySlider) {
            const now = new Date();
            const liveHour = now.getHours() + now.getMinutes() / 60;
            this.timeOfDaySlider.value = liveHour.toFixed(2);
            this.timeOfDayValEl.textContent = `Live (${this.formatHour(liveHour)})`;
        }

        const sig = snapshot.availableActivities.map((a) => a.id).join("|");
        if (sig !== this.renderedActivitySignature) {
            this.renderedActivitySignature = sig;
            this.buildActivityButtons(snapshot.availableActivities);
        }

        for (const key of STAT_KEYS) {
            const value = snapshot.stats[key as StatKey];
            const fill = this.root.querySelector<HTMLElement>(`.fill[data-k="${key}"]`);
            const slider = this.root.querySelector<HTMLInputElement>(`input[data-stat="${key}"]`);
            const valEl = this.root.querySelector<HTMLElement>(`.stat-val[data-k="${key}"]`);
            if (fill) fill.style.width = `${value}%`;
            if (valEl) valEl.textContent = String(Math.round(value));
            if (slider && document.activeElement !== slider) {
                slider.value = String(Math.round(value));
            }
        }

        if (this.hal.micActive) {
            const pct = Math.round(this.hal.noiseLevel * 100);
            const noiseSlider = this.root.querySelector<HTMLInputElement>("#noise");
            const noiseValEl = this.root.querySelector<HTMLElement>("#noise-v");
            if (noiseSlider) noiseSlider.value = String(pct);
            if (noiseValEl) noiseValEl.textContent = `${pct}%`;
        }
    }

    private cloneTuning(src: PersonalityTuning): PersonalityTuning {
        return {
            ...src,
            driftMultiplier: { ...src.driftMultiplier },
            triggerMultiplier: { ...src.triggerMultiplier },
            emotionBias: { ...src.emotionBias },
            abruptReactions: { ...src.abruptReactions },
        };
    }

    private bindPersonalityTuning(): void {
        const indSlider = this.root.querySelector<HTMLInputElement>("#tune-ind")!;
        const indVal = this.root.querySelector<HTMLElement>("#ind-v")!;
        const tauSlider = this.root.querySelector<HTMLInputElement>("#tune-tau")!;
        const tauVal = this.root.querySelector<HTMLElement>("#tau-v")!;
        const lowBatSlider = this.root.querySelector<HTMLInputElement>("#tune-lowbat")!;
        const lowBatVal = this.root.querySelector<HTMLElement>("#lowbat-v")!;
        const driftRoot = this.root.querySelector<HTMLElement>("#tune-drift-list")!;

        indSlider.addEventListener("input", () => {
            const v = Number(indSlider.value);
            indVal.textContent = `${v}%`;
            this.engine.patchTuning({ independence: v / 100 });
        });

        tauSlider.addEventListener("input", () => {
            const v = Number(tauSlider.value);
            tauVal.textContent = `${v.toFixed(1)}s`;
            this.engine.patchTuning({ tauSeconds: v });
        });

        lowBatSlider.addEventListener("input", () => {
            const v = Number(lowBatSlider.value);
            lowBatVal.textContent = `${v.toFixed(2)}×`;
            this.engine.patchTuning({ lowBatteryDrainMultiplier: v });
        });

        for (const key of STAT_KEYS) {
            const statKey = key as StatKey;
            const initial = this.engine.getTuning().driftMultiplier[statKey] ?? 1.0;
            const row = document.createElement("div");
            row.className = "row";
            row.innerHTML = `<label>Drift: ${statKey} <span data-drift-v="${statKey}">${initial.toFixed(2)}×</span></label><input data-drift-s="${statKey}" type="range" min="0" max="2.5" step="0.05" value="${initial.toFixed(2)}" />`;
            const slider = row.querySelector("input")!;
            const label = row.querySelector("span")!;
            slider.addEventListener("input", () => {
                const v = Number(slider.value);
                label.textContent = `${v.toFixed(2)}×`;
                this.engine.patchTuning({ driftMultiplier: { [statKey]: v } });
            });
            driftRoot.appendChild(row);
        }

        const biasSelect = this.root.querySelector<HTMLSelectElement>("#tune-bias-emo")!;
        const biasSlider = this.root.querySelector<HTMLInputElement>("#tune-bias-slider")!;
        const biasVal = this.root.querySelector<HTMLElement>("#tune-bias-v")!;

        const syncBiasUi = () => {
            const emo = biasSelect.value as Emotion;
            const current = this.engine.getTuning().emotionBias[emo] ?? 0;
            biasSlider.value = String(current);
            biasVal.textContent = `${current > 0 ? "+" : ""}${current}`;
        };
        biasSelect.addEventListener("change", syncBiasUi);
        biasSlider.addEventListener("input", () => {
            const emo = biasSelect.value as Emotion;
            const v = Number(biasSlider.value);
            biasVal.textContent = `${v > 0 ? "+" : ""}${v}`;
            this.engine.patchTuning({ emotionBias: { [emo]: v } });
        });
        syncBiasUi();

        const trigSelect = this.root.querySelector<HTMLSelectElement>("#tune-trig-key")!;
        const trigSlider = this.root.querySelector<HTMLInputElement>("#tune-trig-slider")!;
        const trigVal = this.root.querySelector<HTMLElement>("#tune-trig-v")!;

        const syncTrigUi = () => {
            const tr = trigSelect.value as Trigger;
            const current = this.engine.getTuning().triggerMultiplier[tr] ?? 1.0;
            trigSlider.value = String(current);
            trigVal.textContent = `${current.toFixed(1)}×`;
        };
        trigSelect.addEventListener("change", syncTrigUi);
        trigSlider.addEventListener("input", () => {
            const tr = trigSelect.value as Trigger;
            const v = Number(trigSlider.value);
            trigVal.textContent = `${v.toFixed(1)}×`;
            this.engine.patchTuning({ triggerMultiplier: { [tr]: v } });
        });
        syncTrigUi();

        this.root.querySelector("#tune-reset")!.addEventListener("click", () => {
            const restored = this.cloneTuning(this.baseTuning);
            this.engine.setTuning(restored);

            const ind = Math.round((restored.independence ?? 0.5) * 100);
            indSlider.value = String(ind);
            indVal.textContent = `${ind}%`;

            tauSlider.value = restored.tauSeconds.toFixed(1);
            tauVal.textContent = `${restored.tauSeconds.toFixed(1)}s`;

            const lowBat = restored.lowBatteryDrainMultiplier ?? 1.0;
            lowBatSlider.value = lowBat.toFixed(2);
            lowBatVal.textContent = `${lowBat.toFixed(2)}×`;

            for (const key of STAT_KEYS) {
                const statKey = key as StatKey;
                const val = restored.driftMultiplier[statKey] ?? 1.0;
                const s = driftRoot.querySelector<HTMLInputElement>(`input[data-drift-s="${statKey}"]`);
                const l = driftRoot.querySelector<HTMLElement>(`span[data-drift-v="${statKey}"]`);
                if (s) s.value = String(val);
                if (l) l.textContent = `${val.toFixed(2)}×`;
            }

            syncBiasUi();
            syncTrigUi();
        });
    }

    private formatHour(hour: number): string {
        const wrapped = ((hour % 24) + 24) % 24;
        const hh = Math.floor(wrapped);
        const mm = Math.floor((wrapped - hh) * 60);
        return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    }

    private setOverrideHour(hour: number | null): void {
        if (hour === null) {
            this.isLiveTimeOfDay = true;
            const now = new Date();
            const liveHour = now.getHours() + now.getMinutes() / 60;
            this.timeOfDaySlider.value = liveHour.toFixed(2);
            this.timeOfDayValEl.textContent = `Live (${this.formatHour(liveHour)})`;
            this.renderer?.setTimeOfDay?.(hour);
            this.studio?.showcase.setTimeOfDay?.(hour);
        } else {
            this.isLiveTimeOfDay = false;
            this.timeOfDaySlider.value = hour.toFixed(2);
            this.timeOfDayValEl.textContent = this.formatHour(hour);
            this.renderer?.setTimeOfDay?.(hour);
            this.studio?.showcase.setTimeOfDay?.(hour);
        }
    }

    private bindEmotionPreview(): void {
        const applySelection = () => {
            const val = this.emotionSelect.value as Emotion | "";
            this.engine.forceEmotion(val || null);
        };

        this.emotionSelect.addEventListener("change", applySelection);

        const cycle = (dir: number) => {
            const count = ALL_EMOTIONS.length;
            const currentIdx = this.emotionSelect.selectedIndex - 1;
            const nextIdx =
                currentIdx < 0
                    ? dir > 0
                        ? 0
                        : count - 1
                    : (currentIdx + dir + count) % count;

            this.emotionSelect.selectedIndex = nextIdx + 1;
            applySelection();
        };

        this.root.querySelector("#emo-prev")!.addEventListener("click", () => cycle(-1));
        this.root.querySelector("#emo-next")!.addEventListener("click", () => cycle(1));
    }

    private buildStatBars(): void {
        const barsRoot = this.root.querySelector("#bars")!;
        for (const key of STAT_KEYS) {
            const row = document.createElement("div");
            row.className = "bar";
            row.innerHTML = `<span>${key}</span><div class="track"><div class="fill" data-k="${key}"></div><input data-stat="${key}" type="range" min="0" max="100" value="50" /></div><span class="stat-val" data-k="${key}">50</span>`;
            const input = row.querySelector("input")!;
            input.addEventListener("input", () => {
                this.engine.paused = true;
                this.pauseCheckbox.checked = true;
                this.engine.setStat(key as StatKey, Number(input.value));
            });
            barsRoot.appendChild(row);
        }
    }

    private buildTriggerButtons(): void {
        const triggerRoot = this.root.querySelector("#triggers")!;
        for (const trigger of Object.values(Trigger)) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = trigger.replaceAll("_", " ");
            btn.addEventListener("click", () => {
                if (this.emotionSelect.value !== "") {
                    this.emotionSelect.value = "";
                    this.engine.forceEmotion(null);
                }
                this.engine.trigger(trigger, 0);
            });
            triggerRoot.appendChild(btn);
        }

        const playGameBtn = document.createElement("button");
        playGameBtn.type = "button";
        playGameBtn.textContent = "🎮 PLAY GAME";
        playGameBtn.addEventListener("click", () => this.engine.requestGame());
        triggerRoot.appendChild(playGameBtn);
    }

    private bindHardwareInputs(): void {
        const bindRange = (id: string, onChange: (val: number) => void) => {
            const el = this.root.querySelector<HTMLInputElement>(id)!;
            el.addEventListener("input", () => onChange(Number(el.value)));
        };

        bindRange("#battery", (v) => (this.hal.battery = v / 100));
        bindRange("#noise", (v) => (this.hal.noiseLevel = v / 100));
        bindRange("#timescale", (v) => (this.hal.timeScale = v));

        this.timeOfDaySlider.addEventListener("input", () => {
            this.setOverrideHour(Number(this.timeOfDaySlider.value));
        });

        this.root.querySelector("#tod-dawn")!.addEventListener("click", () => this.setOverrideHour(6.75));
        this.root.querySelector("#tod-day")!.addEventListener("click", () => this.setOverrideHour(13.0));
        this.root.querySelector("#tod-sunset")!.addEventListener("click", () => this.setOverrideHour(18.75));
        this.root.querySelector("#tod-night")!.addEventListener("click", () => this.setOverrideHour(22.5));
        this.root.querySelector("#tod-live")!.addEventListener("click", () => this.setOverrideHour(null));

        const tiltx = this.root.querySelector<HTMLInputElement>("#tiltx")!;
        const tilty = this.root.querySelector<HTMLInputElement>("#tilty")!;
        const syncTilt = () => this.hal.setTilt(Number(tiltx.value) / 100, Number(tilty.value) / 100);
        tiltx.addEventListener("input", syncTilt);
        tilty.addEventListener("input", syncTilt);

        this.root.querySelector<HTMLInputElement>("#charging")!.addEventListener("change", (e) => {
            this.hal.charging = (e.target as HTMLInputElement).checked;
        });

        this.pauseCheckbox.addEventListener("change", () => {
            this.engine.paused = this.pauseCheckbox.checked;
        });

        this.root.querySelector("#shake")!.addEventListener("click", () => this.hal.shake());
        this.root.querySelector("#nudge")!.addEventListener("click", () => this.hal.nudge());
        this.root.querySelector("#sim-turn-l")!.addEventListener("click", () => this.hal.simulateCarTurn(-1));
        this.root.querySelector("#sim-turn-r")!.addEventListener("click", () => this.hal.simulateCarTurn(1));
        this.root.querySelector("#sim-brake")!.addEventListener("click", () => this.hal.simulateHardBrake());
        this.root.querySelector("#sim-drop")!.addEventListener("click", () => this.hal.simulateDropAndCrash());

        const noiseSlider = this.root.querySelector<HTMLInputElement>("#noise")!;
        const noiseValEl = this.root.querySelector<HTMLElement>("#noise-v")!;
        const liveMicCheckbox = this.root.querySelector<HTMLInputElement>("#live-mic")!;
        const simMusicCheckbox = this.root.querySelector<HTMLInputElement>("#sim-music")!;

        noiseSlider.addEventListener("input", () => {
            if (!this.hal.micActive) {
                const v = Number(noiseSlider.value);
                noiseValEl.textContent = `${v}%`;
                this.hal.noiseLevel = v / 100;
            }
        });

        liveMicCheckbox.addEventListener("change", async () => {
            if (liveMicCheckbox.checked) {
                const ok = await this.hal.enableMicrophone();
                if (!ok) {
                    liveMicCheckbox.checked = false;
                }
            } else {
                this.hal.disableMicrophone();
                noiseSlider.value = "0";
                noiseValEl.textContent = "0%";
            }
        });

        simMusicCheckbox.addEventListener("change", () => {
            this.hal.musicSimulated = simMusicCheckbox.checked;
        });
    }

    private buildActivityButtons(
        activities: ReadonlyArray<{ id: ActivityId; label: string }>,
    ): void {
        const actRoot = this.root.querySelector("#activities")!;
        actRoot.innerHTML = "";

        const stopBtn = document.createElement("button");
        stopBtn.type = "button";
        stopBtn.textContent = "STOP ACTIVITY";
        stopBtn.addEventListener("click", () => this.engine.forceActivity(null));
        actRoot.appendChild(stopBtn);

        for (const act of activities) {
            if (act.id === CoreActivity.NONE) continue;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = act.label.toUpperCase();
            btn.addEventListener("click", () => {
                this.engine.forceActivity(act.id);
            });
            actRoot.appendChild(btn);
        }
    }

    private buildShowcaseControls(studio: HabitatStudioBridge): void {
        const container = document.createElement("div");

        const heading = document.createElement("h2");
        heading.textContent = "Isolated Prop & Exterior Debugger";
        container.appendChild(heading);

        const row1 = document.createElement("div");
        row1.className = "row";

        const select = document.createElement("select");
        select.style.flex = "1";

        const liveOpt = document.createElement("option");
        liveOpt.value = "";
        liveOpt.textContent = "Live Habitat Room";
        select.appendChild(liveOpt);

        for (const ext of studio.showcase.getExteriors()) {
            const opt = document.createElement("option");
            opt.value = "ext:" + ext.id;
            opt.textContent = "Exterior: " + ext.label;
            select.appendChild(opt);
        }

        for (const def of studio.catalog.getAll()) {
            const opt = document.createElement("option");
            opt.value = "prop:" + def.propId;
            opt.textContent = "Prop: " + def.label;
            select.appendChild(opt);
        }

        const makeBtn = (label: string, onClick: () => void): HTMLButtonElement => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.textContent = label;
            btn.addEventListener("click", onClick);
            return btn;
        };

        const syncSelect = (): void => {
            const t = studio.showcase.getTarget();
            if (!t) {
                select.value = "";
            } else if (t.kind === "PROP") {
                select.value = "prop:" + t.id;
            } else {
                select.value = "ext:" + t.id;
            }
        };

        select.addEventListener("change", () => {
            const val = select.value;
            if (!val) {
                studio.showcase.exit();
                return;
            }
            if (studio.editor.isActive()) {
                studio.editor.setActive(false);
            }
            if (val.startsWith("ext:")) {
                studio.showcase.inspectExterior(val.slice(4));
            } else if (val.startsWith("prop:")) {
                studio.showcase.inspectProp(val.slice(5));
            }
        });

        row1.appendChild(select);
        row1.appendChild(makeBtn("Flip", () => studio.showcase.toggleFlip()));
        row1.appendChild(makeBtn("Focus", () => studio.showcase.toggleFocused()));
        container.appendChild(row1);

        const row2 = document.createElement("div");
        row2.className = "row";
        row2.style.flexWrap = "wrap";
        row2.style.gap = "6px";

        row2.appendChild(makeBtn("Prev", () => { studio.showcase.stepTarget(-1); syncSelect(); }));
        row2.appendChild(makeBtn("Next", () => { studio.showcase.stepTarget(1); syncSelect(); }));
        row2.appendChild(makeBtn("Tap Prop", () => studio.showcase.tapCurrent()));
        row2.appendChild(makeBtn("Exit Showcase", () => { studio.showcase.exit(); syncSelect(); }));
        container.appendChild(row2);

        this.root.prepend(container);
    }
}
