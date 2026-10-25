import { describe, expect, it } from "vitest";
import { defaultFacePose } from "../animation/facePose";
import { personalities } from "./index";

describe("personality render profiles", () => {
  it("exposes distinct scene builders per personality", () => {
    const [dasai, anime] = personalities;
    const sceneA = dasai.render.buildScene(defaultFacePose(), dasai.style);
    const sceneB = anime.render.buildScene(defaultFacePose(), anime.style);

    expect(dasai.render).toBeDefined();
    expect(anime.render).toBeDefined();
    expect(sceneA.primitives.length).toBeGreaterThan(0);
    expect(sceneB.primitives.length).toBeGreaterThan(0);
    expect(sceneA.background).not.toBe(sceneB.background);
  });
});
