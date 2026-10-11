import type { FacePose } from "../animation/facePose";
import type { PersonalityPack } from "../personality/types";

/** Port surface: Canvas now, LVGL/QSPI later. */
export interface FaceRenderer {
  draw(pose: FacePose, personality: PersonalityPack): void;
}
