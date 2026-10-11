import type { EmoteId, MoodId } from "../core/types";

export interface PersonalityStyle {
  background: string;
  eyeFill: string;
  pupil: string;
  highlight: string;
  mouth: string;
  extra: string;
  iris?: string;
  eyeWidth: number;
  eyeHeight: number;
  eyeGap: number;
  eyeY: number;
  roundness: number;
  pupilRatio: number;
  mouthWidth: number;
  shape: "mochi" | "anime";
}

export interface IdleRanges {
  blinkInterval: [number, number];
  blinkDuration: [number, number];
  saccadeInterval: [number, number];
  saccadeAmplitude: [number, number];
  breathHz: number;
  breathAmp: number;
}

export interface EmoteWeight {
  id: EmoteId;
  weight: number;
}

export interface PersonalityPack {
  id: string;
  label: string;
  style: PersonalityStyle;
  idle: IdleRanges;
  moodEmotes: Record<MoodId, EmoteWeight[]>;
}
