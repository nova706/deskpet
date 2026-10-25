import type { FacePose } from "../../animation/facePose";
import { defaultAnimeExpressionState, type AnimeExpressionState } from "./state";

export function buildAnimeExpressionFromPose(pose: FacePose): AnimeExpressionState {
  const state = defaultAnimeExpressionState();
  const expression = (pose as FacePose & { expression?: string }).expression ?? "neutral";

  state.id = expression as AnimeExpressionState["id"];

  switch (state.id) {
    case "happy":
      state.eyeVariant = "wide";
      state.browVariant = "up";
      state.mouthVariant = "smile";
      state.headTilt = 0.08;
      state.blush = 0.75;
      state.sparkle = 1;
      state.faceScale = 0.05;
      break;
    case "sleepy":
      state.eyeVariant = "sleepy";
      state.browVariant = "down";
      state.mouthVariant = "tiny";
      state.headTilt = -0.08;
      state.blush = 0.2;
      state.sparkle = 0;
      state.faceScale = -0.02;
      break;
    case "startled":
      state.eyeVariant = "alert";
      state.browVariant = "up";
      state.mouthVariant = "open";
      state.headTilt = 0.12;
      state.blush = 0.3;
      state.sparkle = 0.7;
      state.faceScale = 0.06;
      break;
    case "annoyed":
      state.eyeVariant = "alert";
      state.browVariant = "angry";
      state.mouthVariant = "frown";
      state.headTilt = -0.06;
      state.blush = 0.05;
      state.sparkle = 0;
      state.faceScale = 0;
      break;
    case "lonely":
      state.eyeVariant = "default";
      state.browVariant = "down";
      state.mouthVariant = "frown";
      state.headTilt = -0.04;
      state.blush = 0.25;
      state.sparkle = 0;
      state.faceScale = 0;
      break;
    case "playful":
      state.eyeVariant = "wide";
      state.browVariant = "up";
      state.mouthVariant = "smile";
      state.headTilt = 0.1;
      state.blush = 0.55;
      state.sparkle = 0.8;
      state.faceScale = 0.04;
      break;
    case "lowPower":
      state.eyeVariant = "sleepy";
      state.browVariant = "down";
      state.mouthVariant = "neutral";
      state.headTilt = -0.1;
      state.blush = 0.08;
      state.sparkle = 0;
      state.faceScale = -0.04;
      break;
    case "neutral":
    default:
      state.eyeVariant = "default";
      state.browVariant = "flat";
      state.mouthVariant = "neutral";
      state.headTilt = 0;
      state.blush = 0.12;
      state.sparkle = 0;
      state.faceScale = 0;
      break;
  }

  return state;
}
