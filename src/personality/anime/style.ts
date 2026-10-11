import type { PersonalityPack } from "../types";

/** Stub pack: same emote ids, different geometry. Art will be filled in later. */
export const animePack: PersonalityPack = {
  id: "anime",
  label: "Anime (stub)",
  style: {
    background: "#0b1020",
    eyeFill: "#f7fbff",
    pupil: "#1a1a28",
    highlight: "#ffffff",
    mouth: "#c45c7a",
    extra: "#ffb4d0",
    iris: "#5b8def",
    eyeWidth: 96,
    eyeHeight: 118,
    eyeGap: 42,
    eyeY: 0.44,
    roundness: 0.55,
    pupilRatio: 0.34,
    mouthWidth: 28,
    shape: "anime",
  },
  idle: {
    blinkInterval: [1.1, 3.8],
    blinkDuration: [0.08, 0.18],
    saccadeInterval: [0.8, 3.2],
    saccadeAmplitude: [0.22, 0.6],
    breathHz: 0.32,
    breathAmp: 0.014,
  },
  moodEmotes: {
    idle: [{ id: "look", weight: 1 }],
    happy: [
      { id: "happyCrescents", weight: 2 },
      { id: "hearts", weight: 2 },
    ],
    lonely: [{ id: "look", weight: 1 }],
    sleepy: [{ id: "sleepy", weight: 1 }],
    startled: [{ id: "startled", weight: 1 }],
    lowPower: [{ id: "lowBattery", weight: 1 }],
    playful: [{ id: "look", weight: 1 }, { id: "hearts", weight: 1 }],
    annoyed: [{ id: "annoyed", weight: 1 }],
  },
};
