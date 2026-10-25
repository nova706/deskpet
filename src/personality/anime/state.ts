import type { FacePose } from "../../animation/facePose";

export type AnimeExpressionId =
  | "neutral"
  | "happy"
  | "sleepy"
  | "startled"
  | "annoyed"
  | "lonely"
  | "playful"
  | "lowPower";

export type AnimeEyeVariant = "default" | "wide" | "sleepy" | "alert";
export type AnimeBrowVariant = "flat" | "up" | "down" | "angry";
export type AnimeMouthVariant = "neutral" | "smile" | "frown" | "open" | "tiny";

export interface AnimeExpressionState {
  id: AnimeExpressionId;
  eyeVariant: AnimeEyeVariant;
  browVariant: AnimeBrowVariant;
  mouthVariant: AnimeMouthVariant;
  headTilt: number;
  blush: number;
  sparkle: number;
  faceScale: number;
}

export function defaultAnimeExpressionState(): AnimeExpressionState {
  return {
    id: "neutral",
    eyeVariant: "default",
    browVariant: "flat",
    mouthVariant: "neutral",
    headTilt: 0,
    blush: 0,
    sparkle: 0,
    faceScale: 0,
  };
}

export function inferAnimeExpressionId(pose: FacePose): AnimeExpressionId {
  const mouth = pose.mouth;
  const leftOpen = pose.left.openness;
  const rightOpen = pose.right.openness;
  const brow = pose.left.brow;
  const active = (pose as FacePose & { expression?: AnimeExpressionId }).expression;

  if (active) return active;
  if (pose.left.crescent > 0.2 || mouth > 0.5) return "happy";
  if (leftOpen < 0.3 && rightOpen < 0.35) return "sleepy";
  if (Math.abs(brow) > 0.55 || mouth < -0.45) return "annoyed";
  if (Math.abs(pose.left.lookX) > 0.55 || Math.abs(pose.right.lookX) > 0.55) return "playful";
  if (Math.abs(pose.jitterX) > 0.8 || Math.abs(pose.jitterY) > 0.8) return "startled";
  if (mouth < -0.15) return "lonely";
  return "neutral";
}

export function resolveAnimeExpression(pose: FacePose): AnimeExpressionState {
  const id = inferAnimeExpressionId(pose);

  switch (id) {
    case "happy":
      return {
        id,
        eyeVariant: "wide",
        browVariant: "up",
        mouthVariant: "smile",
        headTilt: 0.08,
        blush: 0.7,
        sparkle: 1,
        faceScale: 0.04,
      };
    case "sleepy":
      return {
        id,
        eyeVariant: "sleepy",
        browVariant: "down",
        mouthVariant: "tiny",
        headTilt: -0.08,
        blush: 0.2,
        sparkle: 0,
        faceScale: -0.02,
      };
    case "startled":
      return {
        id,
        eyeVariant: "alert",
        browVariant: "up",
        mouthVariant: "open",
        headTilt: 0.12,
        blush: 0.3,
        sparkle: 0.6,
        faceScale: 0.06,
      };
    case "annoyed":
      return {
        id,
        eyeVariant: "alert",
        browVariant: "angry",
        mouthVariant: "frown",
        headTilt: -0.06,
        blush: 0.05,
        sparkle: 0,
        faceScale: 0,
      };
    case "lonely":
      return {
        id,
        eyeVariant: "default",
        browVariant: "down",
        mouthVariant: "frown",
        headTilt: -0.04,
        blush: 0.25,
        sparkle: 0,
        faceScale: 0,
      };
    case "playful":
      return {
        id,
        eyeVariant: "wide",
        browVariant: "up",
        mouthVariant: "smile",
        headTilt: 0.12,
        blush: 0.5,
        sparkle: 0.8,
        faceScale: 0.05,
      };
    case "lowPower":
      return {
        id,
        eyeVariant: "sleepy",
        browVariant: "down",
        mouthVariant: "neutral",
        headTilt: -0.1,
        blush: 0.1,
        sparkle: 0,
        faceScale: -0.03,
      };
    case "neutral":
    default:
      return {
        id: "neutral",
        eyeVariant: "default",
        browVariant: "flat",
        mouthVariant: "neutral",
        headTilt: 0,
        blush: 0.12,
        sparkle: 0,
        faceScale: 0,
      };
  }
}
