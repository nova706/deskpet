import { describe, expect, it } from "vitest";
import { Animator } from "../animation/animator";
import { defaultFacePose } from "../animation/facePose";
import { defaultNeeds } from "../core/types";
import { Director } from "../core/director";
import { personalities } from "./index";
import states from "./anime/states.json";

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

  it("maps moods to base states and cross-fades between them", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    const happy = animator.tick(
      0.016,
      { id: "happy", intensity: 1, needs: defaultNeeds() },
      anime,
      0,
      0,
      0,
    );
    const sleepy = animator.tick(
      0.1,
      { id: "sleepy", intensity: 1, needs: defaultNeeds() },
      anime,
      0,
      0,
      0.1,
    );
    const settling = animator.tick(
      0.1,
      { id: "sleepy", intensity: 1, needs: defaultNeeds() },
      anime,
      0,
      0,
      0.2,
    );

    expect(happy.baseState).toBe("happy_default");
    expect(happy.baseStateFrom).toBe("happy_default");
    expect(happy.baseStatePhase).toBe(1);
    expect(sleepy.baseStateFrom).toBe("happy_default");
    expect(sleepy.baseState).toBe("sleepy_sigh");
    expect(sleepy.baseStatePhase).toBe(0);
    expect(anime.render.buildScene(sleepy, anime.style).primitives).toHaveLength(2);
    expect(settling.baseStatePhase).toBeCloseTo(0.1 / 0.24);
  });

  it("provides independent selectors for all 25 anime states", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const baseStates = anime.baseStates ?? [];
    const emoteStates = anime.emoteStates ?? [];

    expect(baseStates.length + emoteStates.length).toBe(25);
    expect(new Set([...baseStates, ...emoteStates].map((state) => state.id)).size).toBe(25);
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

  it("layers triggered anime emotes over the mood base state", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    animator.play({ id: "hearts" });

    const pose = animator.tick(
      0.016,
      { id: "idle", intensity: 1, needs: defaultNeeds() },
      anime,
      0,
      0,
      0,
    );

    expect(pose.baseState).toBe("neutral_blank");
    expect(pose.emoteState).toBe("loving_kiss");
    expect(pose.emoteStatePhase).toBeGreaterThan(0);
  });

  it("allows the lab to override the mood-driven base state", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    animator.selectBaseState("furious_glare");

    const pose = animator.tick(
      0.016,
      { id: "happy", intensity: 1, needs: defaultNeeds() },
      anime,
      0,
      0,
      0,
    );

    expect(pose.baseState).toBe("furious_glare");
    expect(pose.emoteState).toBeUndefined();
  });

  it("uses the lovey base state for happy moods with high affection", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    const needs = { ...defaultNeeds(), affection: 0.9 };

    const pose = animator.tick(
      0.016,
      { id: "happy", intensity: 1, needs },
      anime,
      0,
      0,
      0,
    );

    expect(pose.baseState).toBe("love_struck");
  });

  it("plays a shake emote independently of the selected base mood", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    const director = new Director(animator, []);

    director.tick(
      0.016,
      { id: "annoyed", intensity: 1, needs: defaultNeeds() },
      anime,
      [{ kind: "shake", at: 1000 }],
      1000,
    );
    const pose = animator.tick(
      0.016,
      { id: "annoyed", intensity: 1, needs: defaultNeeds() },
      anime,
      0,
      0,
      0.016,
    );

    expect(pose.baseState).toBe("furious_glare");
    expect(pose.emoteState).toBe("dizzy_confused");
  });

  it("triggers configured emotes when a mood need drops", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    const director = new Director(animator, []);
    const angryMood = (play: number) => ({
      id: "annoyed" as const,
      intensity: 1,
      needs: { ...defaultNeeds(), play },
    });

    director.tick(0.016, angryMood(0.8), anime, [], 0);
    director.tick(0.016, angryMood(0.6), anime, [], 16);
    const pose = animator.tick(0.016, angryMood(0.6), anime, 0, 0, 0.032);

    expect(pose.emoteState).toBe("playful_gasp");
  });

  it("selects random emotes from the current mood's state pool", () => {
    const anime = personalities.find((personality) => personality.id === "anime")!;
    const animator = new Animator();
    const director = new Director(animator, []);
    const mood = { id: "happy" as const, intensity: 1, needs: defaultNeeds() };

    director.tick(5, mood, anime, [], 5000);
    const pose = animator.tick(0.016, mood, anime, 0, 0, 5.016);

    expect(anime.emoteStates?.some((state) => state.id === pose.emoteState)).toBe(true);
  });
});
