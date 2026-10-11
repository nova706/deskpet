import { clamp01, defaultNeeds, type Needs, type PetEvent } from "./types";

export interface NeedsTickInput {
  dtSec: number;
  battery: number;
  charging: boolean;
  hourOfDay: number;
  secondsSinceInteraction: number;
  events: PetEvent[];
  imuBurst: number;
}

const DECAY = {
  affection: 0.008,
  play: 0.012,
  calmRecover: 0.018,
};

export class NeedsStore {
  needs: Needs = defaultNeeds();
  /** When true, emulator sliders own the vector; decay/events do not run. */
  labLocked = false;

  apply(partial: Partial<Needs>): void {
    this.needs = {
      ...this.needs,
      ...Object.fromEntries(
        Object.entries(partial).map(([k, v]) => [k, clamp01(v ?? 0)]),
      ),
    } as Needs;
  }

  tick(input: NeedsTickInput): Needs {
    if (this.labLocked) return { ...this.needs };

    const n = { ...this.needs };
    const dt = input.dtSec;

    n.affection = clamp01(n.affection - DECAY.affection * dt);
    n.play = clamp01(n.play - DECAY.play * dt);
    n.calm = clamp01(n.calm + DECAY.calmRecover * dt);

    const energyTarget = input.charging
      ? Math.max(input.battery, 0.55)
      : input.battery;
    const energyRate = input.charging ? 0.08 : 0.04;
    n.energy = clamp01(n.energy + (energyTarget - n.energy) * energyRate * dt);

    const late = hourSleepBias(input.hourOfDay);
    const idle = Math.min(1, input.secondsSinceInteraction / 180);
    const sleepTarget = clamp01(0.15 + late * 0.55 + idle * 0.35 - n.play * 0.2);
    n.sleepiness = clamp01(n.sleepiness + (sleepTarget - n.sleepiness) * 0.05 * dt);

    if (input.imuBurst > 0.4) {
      n.calm = clamp01(n.calm - input.imuBurst * 0.35);
      n.sleepiness = clamp01(n.sleepiness - 0.12);
    }

    for (const e of input.events) {
      switch (e.kind) {
        case "touch":
          n.affection = clamp01(n.affection + 0.08);
          n.sleepiness = clamp01(n.sleepiness - 0.05);
          n.calm = clamp01(n.calm - 0.02);
          break;
        case "shake":
          n.calm = clamp01(n.calm - 0.35);
          n.sleepiness = clamp01(n.sleepiness - 0.2);
          n.play = clamp01(n.play + 0.05);
          break;
        case "gameHit":
          n.play = clamp01(n.play + 0.12);
          n.affection = clamp01(n.affection + 0.06);
          n.sleepiness = clamp01(n.sleepiness - 0.08);
          break;
        case "chargeStart":
          n.energy = clamp01(n.energy + 0.05);
          break;
        case "lowBattery":
          n.energy = Math.min(n.energy, 0.2);
          break;
        default:
          break;
      }
    }

    if (n.energy < 0.25) n.play = clamp01(n.play * 0.98);
    this.needs = n;
    return { ...n };
  }
}

export function hourSleepBias(hour: number): number {
  if (hour >= 22 || hour < 6) return 1;
  if (hour >= 20) return 0.55;
  if (hour >= 13 && hour < 15) return 0.25;
  return 0;
}
