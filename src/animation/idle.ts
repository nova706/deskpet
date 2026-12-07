import type { Emotion } from "../core/emotions";
import type { Stats } from "../core/stats";
import { lerp } from "./math";
import type { IdleRanges } from "../personality/types";

export interface IdleParams {
  blinkInterval: number;
  blinkDuration: number;
  lidRest: number;
  saccadeInterval: number;
  saccadeAmplitude: number;
  breathHz: number;
  breathAmp: number;
  pupilScale: number;
  jitter: number;
  gazeBiasX: number;
  gazeBiasY: number;
}

export function idleParamsFromState(
  emotion: Emotion,
  stats: Stats,
  ranges: IdleRanges,
  tiltX = 0,
  tiltY = 0,
): IdleParams {
  const energy = stats.energy / 100;
  const social = stats.social / 100;
  const excitement = emotion === "JOYFUL" || emotion === "MAD" ? 0.35
    : emotion === "INTIMATE" ? 0.18
    : emotion === "BORED" || emotion === "IDLE" || emotion === "TIRED" ? 0
    : 0.08;
  const sleepyEmotion =
    emotion === "TIRED" || emotion === "DEPRESSED" || emotion === "DESPAIR"
      ? 0.35
      : 0;
  const excited = clamp(social * 0.3 + energy * 0.25 + excitement);
  const sleepy = clamp((1 - energy) * 0.65 + sleepyEmotion);
  const low = 1 - energy * 0.4;

  const blinkT = clamp(sleepy * 0.75 + low * 0.2 - excited * 0.55);
  const saccadeT = clamp(1 - excited * 0.8 + sleepy * 0.5);

  return {
    blinkInterval: lerp(ranges.blinkInterval[0], ranges.blinkInterval[1], blinkT),
    blinkDuration: lerp(ranges.blinkDuration[0], ranges.blinkDuration[1], sleepy),
    lidRest: lerp(1, 0.42, clamp(sleepy * 0.85)),
    saccadeInterval: lerp(
      ranges.saccadeInterval[0],
      ranges.saccadeInterval[1],
      saccadeT,
    ),
    saccadeAmplitude: lerp(
      ranges.saccadeAmplitude[0],
      ranges.saccadeAmplitude[1],
      1 - sleepy,
    ),
    breathHz: ranges.breathHz * lerp(1.25, 0.55, sleepy) * lerp(1, 1.2, excited),
    breathAmp: ranges.breathAmp,
    pupilScale: lerp(
      0.82,
      1.18,
      clamp(social * 0.5 + excited * 0.35 - (emotion === "MAD" ? 0.35 : 0)),
    ),
    jitter: lerp(0.35, 1.4, excited) * (1 - sleepy * 0.7),
    gazeBiasX: clamp(tiltX, -1, 1) * 0.35,
    gazeBiasY: clamp(tiltY, -1, 1) * 0.25 + sleepy * 0.12,
  };
}

function clamp(n: number, a = 0, b = 1): number {
  return Math.max(a, Math.min(b, n));
}
