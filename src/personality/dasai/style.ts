import type { PersonalityPack } from "../types";

/** Tweak these numbers while iterating the Mochi-like face in the browser. */
export const dasaiPack: PersonalityPack = {
  id: "dasai",
  label: "Dasai",
  style: {
    background: "#050505",
    eyeFill: "#f4f1ea",
    pupil: "#14110f",
    highlight: "#ffffff",
    mouth: "#14110f",
    extra: "#ff8fab",
    eyeWidth: 118,
    eyeHeight: 128,
    eyeGap: 28,
    eyeY: 0.46,
    roundness: 0.92,
    pupilRatio: 0.42,
    mouthWidth: 36,
    shape: "mochi",
  },
  idle: {
    blinkInterval: [0.85, 4.2],
    blinkDuration: [0.09, 0.22],
    saccadeInterval: [0.7, 3.6],
    saccadeAmplitude: [0.18, 0.55],
    breathHz: 0.28,
    breathAmp: 0.018,
  },
  moodEmotes: {
    idle: [{ id: "look", weight: 1 }],
    happy: [
      { id: "happyCrescents", weight: 3 },
      { id: "hearts", weight: 1 },
    ],
    lonely: [{ id: "look", weight: 2 }, { id: "sleepy", weight: 1 }],
    sleepy: [{ id: "sleepy", weight: 3 }],
    startled: [{ id: "startled", weight: 1 }],
    lowPower: [{ id: "lowBattery", weight: 1 }],
    playful: [
      { id: "look", weight: 2 },
      { id: "happyCrescents", weight: 1 },
    ],
    annoyed: [{ id: "annoyed", weight: 1 }],
  },
};
