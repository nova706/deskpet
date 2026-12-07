import type { Emotion } from "../../core/emotions";
import type { Trigger } from "../../core/triggers";
import type { EmoteId } from "../../animation/emotes";
import type { EmoteWeight, PersonalityStateOption } from "../types";
import states from "./states.json";

enum Expression {
    HAPPY_DEFAULT = "happy_default",
    JOYFUL = "joyful",
    EXCITED = "excited",
    LOVING_KISS = "loving_kiss",
    PLEADING_HOPEFUL = "pleading_hopeful",
    SAD_DISAPPOINTED = "sad_disappointed",
    MISCHIEVOUS_ANGRY = "mischievous_angry",
    SMUG_CONTENT = "smug_content",
    ANXIOUS_WORRY = "anxious_worry",
    PLAYFUL_WINK = "playful_wink",
    NEUTRAL_BLANK = "neutral_blank",
    SQUINT_LAUGHING = "squint_laughing",
    BORED_UNAMUSED = "bored_unamused",
    SURPRISED_GASP = "surprised_gasp",
    DISAPPOINTED = "disappointed",
    FURIOUS_GLARE = "furious_glare",
    SOBBING_MISERABLE = "sobbing_miserable",
    CUTE_GLAMOUR = "cute_glamour",
    DIZZY_CONFUSED = "dizzy_confused",
    PLAYFUL_BLEP = "playful_blep",
    SLEEPY_SIGH = "sleepy_sigh",
    PLAYFUL_GASP = "playful_gasp",
    PROUD_SATISFIED = "proud_satisfied",
    LOVE_STRUCK = "love_struck",
    KNOCKED_OUT = "knocked_out",
    HAPPY_UWU = "happy_uwu",
    TIRED_UWU = "tired_uwu"
};

const emotionStates: Record<Emotion, string> = {
  JOYFUL: Expression.JOYFUL,
  INTIMATE: Expression.LOVE_STRUCK,
  PEACEFUL: Expression.HAPPY_DEFAULT,
  CONTENT: Expression.SMUG_CONTENT,
  BORED: Expression.BORED_UNAMUSED,
  DISAPPOINTED: Expression.DISAPPOINTED,
  HURT: Expression.SAD_DISAPPOINTED,
  DEPRESSED: Expression.SOBBING_MISERABLE,
  DESPAIR: Expression.SOBBING_MISERABLE,
  MAD: Expression.FURIOUS_GLARE,
  IDLE: Expression.NEUTRAL_BLANK,
  TIRED: Expression.TIRED_UWU,
};

export const animeTriggerEmotes: Partial<Record<Trigger, string>> = {
    FEED: "charged",
    PLAY: "happyCrescents",
    PET: "hearts",
    PRAISE: "happyCrescents",
    SCOLD: "annoyed",
    GIFT: "charged",
    WIN_GAME: "happyCrescents",
    LOSE_GAME: "annoyed",
    LOUD_NOISE: "startled",
    SHAKE: "startled",
    NUDGE: "look",
    NAP: "sleepy",
    IGNORE_TICK: "sleepy",
};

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

export const animeEmotionEmotes: Record<Emotion, EmoteWeight[]> = {
  JOYFUL: [
    { id: "happyCrescents", weight: 3 },
    { id: "hearts", weight: 1 },
  ],
  INTIMATE: [{ id: "hearts", weight: 3 }, { id: "happyCrescents", weight: 1 }],
  PEACEFUL: [{ id: "sleepy", weight: 2 }, { id: "look", weight: 1 }],
  CONTENT: [{ id: "look", weight: 1 }],
  BORED: [
    { id: "look", weight: 2 },
    { id: "sleepy", weight: 1 },
  ],
  DISAPPOINTED: [{ id: "annoyed", weight: 1 }, { id: "look", weight: 1 }],
  HURT: [{ id: "sleepy", weight: 1 }, { id: "look", weight: 1 }],
  DEPRESSED: [{ id: "sleepy", weight: 2 }],
  DESPAIR: [{ id: "lowBattery", weight: 1 }],
  MAD: [{ id: "annoyed", weight: 1 }],
  IDLE: [{ id: "look", weight: 1 }],
  TIRED: [{ id: "sleepy", weight: 3 }],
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

export function animeEmotionStateFor(emotion: Emotion): string {
  return emotionStates[emotion];
}

export function animeEmoteStateFor(emote: string): string | undefined {
  if (emoteStateIdsSet.has(emote)) return emote;
  return legacyEmoteStates[emote as EmoteId];
}
