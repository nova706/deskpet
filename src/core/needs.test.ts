import { describe, expect, it } from "vitest";
import { hourSleepBias, NeedsStore } from "./needs";
import { defaultNeeds, type PetEvent } from "./types";

describe("NeedsStore", () => {
  it("decays affection and play over time", () => {
    const store = new NeedsStore();
    store.apply({ affection: 1, play: 1, calm: 0.5 });
    store.tick({
      dtSec: 10,
      battery: 0.8,
      charging: false,
      hourOfDay: 12,
      secondsSinceInteraction: 0,
      events: [],
      imuBurst: 0,
    });
    expect(store.needs.affection).toBeLessThan(1);
    expect(store.needs.play).toBeLessThan(1);
  });

  it("touch raises affection", () => {
    const store = new NeedsStore();
    store.apply({ affection: 0.4 });
    store.tick({
      dtSec: 0,
      battery: 0.8,
      charging: false,
      hourOfDay: 12,
      secondsSinceInteraction: 1,
      events: [{ kind: "touch", at: 0 }],
      imuBurst: 0,
    });
    expect(store.needs.affection).toBeGreaterThan(0.4);
  });

  it("energy tracks battery and charging recovers faster", () => {
    const a = new NeedsStore();
    const b = new NeedsStore();
    a.apply({ energy: 0.2 });
    b.apply({ energy: 0.2 });
    const base = {
      dtSec: 2,
      hourOfDay: 12,
      secondsSinceInteraction: 0,
        events: [] as PetEvent[],
      imuBurst: 0,
    };
    a.tick({ ...base, battery: 0.9, charging: false });
    b.tick({ ...base, battery: 0.9, charging: true });
    expect(b.needs.energy).toBeGreaterThan(a.needs.energy);
  });

  it("lab lock ignores decay", () => {
    const store = new NeedsStore();
    store.labLocked = true;
    store.apply({ affection: 0.5 });
    store.tick({
      dtSec: 30,
      battery: 0.1,
      charging: false,
      hourOfDay: 23,
      secondsSinceInteraction: 400,
      events: [{ kind: "shake", at: 0 }],
      imuBurst: 1,
    });
    expect(store.needs.affection).toBeCloseTo(0.5);
  });

  it("hourSleepBias is high at night", () => {
    expect(hourSleepBias(23)).toBe(1);
    expect(hourSleepBias(12)).toBe(0);
  });
});

describe("defaultNeeds", () => {
  it("starts balanced", () => {
    const n = defaultNeeds();
    expect(n.calm).toBeGreaterThan(0.5);
    expect(n.sleepiness).toBeLessThan(0.5);
  });
});
