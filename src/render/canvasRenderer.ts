import type { RenderScene } from "./scene";
import type { FaceRenderer } from "./faceRenderer";

export class CanvasFaceRenderer implements FaceRenderer {
  constructor(private readonly ctx: CanvasRenderingContext2D) {}

    draw(scene: RenderScene): void {
    const c = this.ctx;
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
      if (scene.background) {
          c.fillStyle = scene.background;
          c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      }

      for (const primitive of scene.primitives) {
          primitive(c);
      }
  }
}
