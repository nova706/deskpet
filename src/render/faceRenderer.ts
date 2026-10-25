import type { RenderScene } from "./scene";

/** Port surface: Canvas now, LVGL/QSPI later. */
export interface FaceRenderer {
    draw(scene: RenderScene): void;
}
