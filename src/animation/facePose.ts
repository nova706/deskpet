export interface EyePose {
  /** 1 = fully open, 0 = shut. */
  openness: number;
  squint: number;
  lookX: number;
  lookY: number;
  pupilScale: number;
  /** Happy closed-eye crescents. */
  crescent: number;
  /** -1 angry down, +1 surprised up. */
  brow: number;
  /** Horizontal squash (startle / squeeze). */
  squash: number;
}

export type ExtraKind = "spark" | "heart" | "zzz" | "bolt";

export interface FaceExtra {
  kind: ExtraKind;
  x: number;
  y: number;
  t: number;
  scale: number;
}

export interface FacePose {
  breath: number;
  jitterX: number;
  jitterY: number;
  left: EyePose;
  right: EyePose;
  /** 0 hidden, + smile, - frown. */
  mouth: number;
  extras: FaceExtra[];
  expression?: string;
  expressionPhase?: number;
  headTilt?: number;
  baseState?: string;
  baseStateFrom?: string;
  baseStatePhase?: number;
  emoteState?: string;
  emoteStatePhase?: number;
}

export function defaultEye(): EyePose {
  return {
    openness: 1,
    squint: 0,
    lookX: 0,
    lookY: 0,
    pupilScale: 1,
    crescent: 0,
    brow: 0,
    squash: 0,
  };
}

export function defaultFacePose(): FacePose {
  return {
    breath: 0,
    jitterX: 0,
    jitterY: 0,
    left: defaultEye(),
    right: defaultEye(),
    mouth: 0.15,
    extras: [],
    expression: "neutral",
    expressionPhase: 0,
    headTilt: 0,
    baseStatePhase: 1,
    emoteStatePhase: 0,
  };
}

export function cloneEye(e: EyePose): EyePose {
  return { ...e };
}

export function mixEye(a: EyePose, b: EyePose, t: number): EyePose {
  return {
    openness: a.openness + (b.openness - a.openness) * t,
    squint: a.squint + (b.squint - a.squint) * t,
    lookX: a.lookX + (b.lookX - a.lookX) * t,
    lookY: a.lookY + (b.lookY - a.lookY) * t,
    pupilScale: a.pupilScale + (b.pupilScale - a.pupilScale) * t,
    crescent: a.crescent + (b.crescent - a.crescent) * t,
    brow: a.brow + (b.brow - a.brow) * t,
    squash: a.squash + (b.squash - a.squash) * t,
  };
}
