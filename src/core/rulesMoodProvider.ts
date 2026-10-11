import type { MoodId, MoodProvider, MoodSnapshot, WorldContext } from "./types";

export class RulesMoodProvider implements MoodProvider {
  update(world: WorldContext): MoodSnapshot {
    const { needs, battery, charging, imuBurst, secondsSinceInteraction } =
      world;

    if (imuBurst > 0.65) {
      return snap("startled", Math.min(1, imuBurst), needs);
    }
    if (battery < 0.15 && !charging) {
      return snap("lowPower", 1 - battery, needs);
    }
    if (needs.calm < 0.28) {
      return snap("annoyed", 1 - needs.calm, needs);
    }
    if (needs.sleepiness > 0.62 || (needs.energy < 0.28 && !charging)) {
      return snap(
        "sleepy",
        Math.max(needs.sleepiness, 1 - needs.energy),
        needs,
      );
    }
    if (needs.play > 0.62 && needs.energy > 0.35) {
      return snap("playful", needs.play, needs);
    }
    if (needs.affection > 0.7 && secondsSinceInteraction < 12) {
      return snap("happy", needs.affection, needs);
    }
    if (needs.affection < 0.28 || secondsSinceInteraction > 90) {
      const lonely = Math.max(
        1 - needs.affection,
        Math.min(1, secondsSinceInteraction / 180),
      );
      return snap("lonely", lonely, needs);
    }
    if (charging && battery > 0.2) {
      return snap("happy", 0.45, needs);
    }
    return snap("idle", 0.35, needs);
  }
}

function snap(id: MoodId, intensity: number, needs: WorldContext["needs"]): MoodSnapshot {
  return { id, intensity: Math.max(0, Math.min(1, intensity)), needs: { ...needs } };
}

/**
 * Placeholder for a later LMStudio-backed provider.
 * Keep the same MoodSnapshot contract; fall back to rules if the laptop is offline.
 */
export class LlmMoodProvider implements MoodProvider {
  constructor(private readonly fallback: MoodProvider) {}

  update(world: WorldContext): MoodSnapshot {
    // Later: POST world as JSON to http://localhost:1234/v1/chat/completions
    return this.fallback.update(world);
  }
}
