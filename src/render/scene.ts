export interface RenderScene {
  background?: string;
  primitives: Array<(ctx: CanvasRenderingContext2D) => void>;
}

export function combineScenes(...scenes: Array<RenderScene | null | undefined>): RenderScene {
  const primitives: Array<(ctx: CanvasRenderingContext2D) => void> = [];
  let background: string | undefined;

  for (const scene of scenes) {
    if (!scene) continue;
    if (scene.background !== undefined) background = scene.background;
    primitives.push(...scene.primitives);
  }

  return { background, primitives };
}
