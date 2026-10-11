import { describe, expect, it } from "vitest";
import { RulesMoodProvider } from "./rulesMoodProvider";
import { defaultNeeds, type WorldContext } from "./types";

function world(over: Partial<WorldContext> = {}): WorldContext {
  return {
    needs: defaultNeeds(),
    battery: 0.8,
    charging: false,
    secondsSinceInteraction: 2,
    lastEvents: [],
    imuBurst: 0,
    personalityId: "dasai",
    hourOfDay: 12,
    ...over,
  };
}

describe("RulesMoodProvider", () => {
  const rules = new RulesMoodProvider();

  it("startles on imu burst", () => {
    expect(rules.update(world({ imuBurst: 0.9 })).id).toBe("startled");
  });

  it("is lowPower when battery is empty", () => {
    expect(rules.update(world({ battery: 0.05 })).id).toBe("lowPower");
  });

  it("is sleepy when sleepiness is high", () => {
    const needs = defaultNeeds();
    needs.sleepiness = 0.85;
    expect(rules.update(world({ needs })).id).toBe("sleepy");
  });

  it("is playful when play is high and energy allows", () => {
    const needs = defaultNeeds();
    needs.play = 0.8;
    needs.energy = 0.7;
    needs.sleepiness = 0.1;
    needs.calm = 0.8;
    expect(rules.update(world({ needs })).id).toBe("playful");
  });

  it("is lonely after long neglect", () => {
    const needs = defaultNeeds();
    needs.affection = 0.15;
    expect(
      rules.update(world({ needs, secondsSinceInteraction: 120 })).id,
    ).toBe("lonely");
  });

  it("is annoyed when calm collapses", () => {
    const needs = defaultNeeds();
    needs.calm = 0.1;
    expect(rules.update(world({ needs })).id).toBe("annoyed");
  });
});
