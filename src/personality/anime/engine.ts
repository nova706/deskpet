import type { EmoteId, MoodId, MoodSnapshot } from "../../core/types";
import type { PersonalityStateOption } from "../types";
import states from "./states.json";

const baseStateIds = [
  "neutral_blank",
  "happy_default",
  "sad_disappointed",
  "sleepy_sigh",
  "surprised_gasp",
  "knocked_out",
  "playful_blep",
  "furious_glare",
  "love_struck",
] as const;

const emoteStateIds = Object.keys(states.emotes).filter(
  (id) => !baseStateIds.includes(id as (typeof baseStateIds)[number]),
);

function options(ids: readonly string[]): PersonalityStateOption[] {
  return ids.map((id) => ({
    id,
    label: id.replaceAll("_", " "),
  }));
}

export const animeBaseStates = options(baseStateIds);
export const animeEmoteStates = options(emoteStateIds);

const moodBaseStates: Record<MoodId, string> = {
  idle: "neutral_blank",
  happy: "happy_default",
  lonely: "sad_disappointed",
  sleepy: "sleepy_sigh",
  startled: "surprised_gasp",
  lowPower: "knocked_out",
  playful: "playful_blep",
  annoyed: "furious_glare",
};

const legacyEmoteStates: Partial<Record<EmoteId, string>> = {
  happyCrescents: "joyful",
  sleepy: "sleepy_sigh",
  startled: "dizzy_confused",
  hearts: "loving_kiss",
  lowBattery: "sobbing_miserable",
  charged: "excited",
  look: "playful_wink",
  annoyed: "mischievous_angry",
};

const emoteStateIdsSet = new Set(emoteStateIds);

export function animeBaseStateFor(mood: MoodSnapshot): string {
  if (mood.id === "happy" && mood.needs.affection >= 0.72) return "love_struck";
  return moodBaseStates[mood.id];
}

export function animeEmoteStateFor(emote: string): string | undefined {
  if (emoteStateIdsSet.has(emote)) return emote;
  return legacyEmoteStates[emote as EmoteId];
}

export const animeMoodEmotes = {
  idle: [{ id: "bored_unamused", weight: 1 }, { id: "smug_content", weight: 1 }],
  happy: [{ id: "joyful", weight: 2 }, { id: "loving_kiss", weight: 1 }],
  lonely: [{ id: "pleading_hopeful", weight: 2 }, { id: "sobbing_miserable", weight: 1 }],
  sleepy: [{ id: "cute_glamour", weight: 1 }, { id: "happy_uwu", weight: 1 }],
  startled: [{ id: "anxious_worry", weight: 1 }],
  lowPower: [{ id: "sobbing_miserable", weight: 1 }],
  playful: [{ id: "playful_wink", weight: 2 }, { id: "squint_laughing", weight: 1 }],
  annoyed: [{ id: "mischievous_angry", weight: 2 }, { id: "playful_gasp", weight: 1 }],
};
