import { describe, expect, it } from "vitest";
import { EmotionMachine } from "./gameMachine";
import { BASELINE } from "./stats";

describe("EmotionMachine", () => {
  it("applies user triggers to bounded raw stats", () => {
    const machine = new EmotionMachine();
    machine.setStats({ wellbeing: 96 });

    expect(machine.trigger("FEED", "user")).toBe(true);
    expect(machine.state().rawStats.wellbeing).toBe(100);
    expect(machine.state().rawStats.energy).toBe(BASELINE.energy + 5);
  });

  it("enforces source, emotion, and cooldown rules", () => {
    const machine = new EmotionMachine({
      tauSeconds: 0.01,
      maxStatRate: 1000,
      minDwellMs: 1500,
      hysteresis: 0,
      idleTriggerIntervalMs: 60_000,
    });

    expect(machine.trigger("SHAKE", "user")).toBe(false);
    expect(machine.trigger("IGNORE_TICK", "user")).toBe(false);
    machine.setStats({ wellbeing: 8, energy: 12, social: 10, confidence: 10 });
    for (let i = 0; i < 5; i++) machine.tick(1500);
    expect(machine.state().emotion).toBe("DESPAIR");
    expect(machine.trigger("NAP", "user")).toBe(false);
    expect(machine.trigger("PET", "device")).toBe(true);
    expect(machine.trigger("PET", "device")).toBe(false);

    machine.tick(500);
    expect(machine.trigger("PET", "device")).toBe(true);
  });

  it("drifts stats and applies the timed ignore trigger", () => {
    const machine = new EmotionMachine({
      tauSeconds: 4,
      maxStatRate: 6,
      minDwellMs: 1500,
      hysteresis: 6,
      idleTriggerIntervalMs: 1000,
    });

    machine.tick(1000);
    const state = machine.state();
    expect(state.rawStats.wellbeing).toBeCloseTo(BASELINE.wellbeing - 0.015 - 1);
    expect(state.rawStats.social).toBeCloseTo(BASELINE.social - 0.025 - 3);
  });

  it("smooths stats before moving along the emotion ladder", () => {
    const machine = new EmotionMachine({
      tauSeconds: 0.01,
      maxStatRate: 1000,
      minDwellMs: 0,
      hysteresis: 0,
      idleTriggerIntervalMs: 60_000,
    });
    machine.setStats({ wellbeing: 8, energy: 12, social: 10, confidence: 10 });

    machine.tick(1000);

    expect(machine.state().targetEmotion).toBe("DESPAIR");
    expect(machine.state().emotion).toBe("BORED");
  });

  it("follows battery and charging input without depending on hardware APIs", () => {
    const machine = new EmotionMachine();
    machine.setStats({ energy: 10 });
    machine.tick(1000, { battery: 0.9, charging: true });

    expect(machine.state().rawStats.energy).toBeGreaterThan(10);
  });

  it("holds stats while lab-locked but still supports direct editing", () => {
    const machine = new EmotionMachine();
    machine.labLocked = true;
    machine.setStats({ wellbeing: 90 });
    machine.tick(60_000);

    expect(machine.state().rawStats.wellbeing).toBe(90);
    expect(machine.state().stats.wellbeing).toBe(90);
  });
});
