import { describe, expect, it } from "vitest";
import { Animator } from "../animation/animator";
import { defaultFacePose } from "../animation/facePose";
import { Director } from "../core/director";
import type { GameState } from "../core/gameMachine";
import { BASELINE } from "../core/stats";
import { personalities } from "./index";
import states from "./anime/states.json";

function gameState(
  emotion: GameState["emotion"],
  stats = { ...BASELINE },
): GameState {
  return {
    emotion,
    targetEmotion: emotion,
    stats,
    rawStats: { ...stats },
  };
}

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

  it("maps game emotions to base states and cross-fades between them", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    const joyful = animator.tick(0.016, gameState("JOYFUL"), anime, 0, 0, 0);
    const tired = animator.tick(0.1, gameState("TIRED"), anime, 0, 0, 0.1);
    const settling = animator.tick(0.1, gameState("TIRED"), anime, 0, 0, 0.2);

    expect(joyful.baseState).toBe("joyful");
    expect(joyful.baseStateFrom).toBe("joyful");
    expect(joyful.baseStatePhase).toBe(1);
    expect(tired.baseStateFrom).toBe("joyful");
    expect(tired.baseState).toBe("tired_uwu");
    expect(tired.baseStatePhase).toBe(0);
    expect(anime.render.buildScene(tired, anime.style).primitives).toHaveLength(2);
    expect(settling.baseStatePhase).toBeCloseTo(0.1 / 0.24);
  });

  it("maps game emotions to personality-specific expressions", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const pose = new Animator().tick(
      0.016,
      gameState("INTIMATE"),
      anime,
      0,
      0,
      0,
    );

    expect(pose.baseState).toBe("love_struck");
  });

  it("provides independent selectors for all configured anime states", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const baseStates = anime.baseStates ?? [];
    const emoteStates = anime.emoteStates ?? [];

    expect(baseStates.length + emoteStates.length).toBe(Object.keys(states.emotes).length);
    expect(new Set([...baseStates, ...emoteStates].map((state) => state.id)).size).toBe(
      Object.keys(states.emotes).length,
    );
  });

  it("resolves every path referenced by anime states", () => {
    const pathIds = new Set(
      Object.values(states.parts_map).flatMap((group) => Object.keys(group)),
    );

    for (const [stateId, state] of Object.entries(states.emotes)) {
      for (const pathId of Object.values(state)) {
        expect(pathIds.has(pathId), `${stateId} references ${pathId}`).toBe(true);
      }
    }
  });

  it("layers triggered anime emotes over the emotion base state", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    animator.play({ id: "hearts" });

    const pose = animator.tick(0.016, gameState("CONTENT"), anime, 0, 0, 0);

    expect(pose.baseState).toBe("smug_content");
    expect(pose.emoteState).toBe("loving_kiss");
    expect(pose.emoteStatePhase).toBeGreaterThan(0);
  });

  it("allows the lab to override the emotion-driven base state", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    animator.selectBaseState("furious_glare");

    const pose = animator.tick(0.016, gameState("JOYFUL"), anime, 0, 0, 0);

    expect(pose.baseState).toBe("furious_glare");
    expect(pose.emoteState).toBeUndefined();
  });

  it("plays a shake emote independently of the current emotion", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    const director = new Director(animator, []);

    director.tick(
      0.016,
      gameState("MAD"),
      anime,
      [{ kind: "shake", at: 1000 }],
      1000,
    );
    const pose = animator.tick(0.016, gameState("MAD"), anime, 0, 0, 0.016);

    expect(pose.baseState).toBe("furious_glare");
    expect(pose.emoteState).toBe("dizzy_confused");
  });

  it("selects random emotes from the current emotion's state pool", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    const director = new Director(animator, []);
    const state = gameState("JOYFUL");

    director.tick(5, state, anime, [], 5000);
    const pose = animator.tick(0.016, state, anime, 0, 0, 5.016);

    expect(anime.emoteStates?.some((option) => option.id === pose.emoteState)).toBe(true);
  });
});
