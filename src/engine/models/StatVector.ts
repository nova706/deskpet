import type { StatKey } from "../../contracts/PersonalityTuning";

export const STAT_KEYS: StatKey[] = ["wellbeing", "energy", "social", "confidence"];

export class StatVector {
  wellbeing: number;
  energy: number;
  social: number;
  confidence: number;

  constructor(wellbeing = 65, energy = 40, social = 55, confidence = 60) {
    this.wellbeing = StatVector.clamp(wellbeing);
    this.energy = StatVector.clamp(energy);
    this.social = StatVector.clamp(social);
    this.confidence = StatVector.clamp(confidence);
  }

  static clamp(value: number): number {
    return Math.max(0, Math.min(100, value));
  }

  clone(): StatVector {
    return new StatVector(this.wellbeing, this.energy, this.social, this.confidence);
  }

  set(key: StatKey, value: number): void {
    this[key] = StatVector.clamp(value);
  }

  add(key: StatKey, delta: number): void {
    this[key] = StatVector.clamp(this[key] + delta);
  }

  distanceTo(other: StatVector): number {
    const dw = this.wellbeing - other.wellbeing;
    const de = this.energy - other.energy;
    const ds = this.social - other.social;
    const dc = this.confidence - other.confidence;
    return Math.sqrt(dw * dw + de * de + ds * ds + dc * dc);
  }

  toRecord(): Record<StatKey, number> {
    return {
      wellbeing: this.wellbeing,
      energy: this.energy,
      social: this.social,
      confidence: this.confidence,
    };
  }
}
