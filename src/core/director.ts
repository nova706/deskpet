import type { Animator, EmotePlay } from "../animation/animator";
import type { EmoteId } from "../animation/emotes";
import type { GameState } from "./gameMachine";
import type { PetEvent, PetEventKind } from "./events";
import type { MiniGame } from "../games/types";
import type { PersonalityPack } from "../personality/types";
import { triggerForEvent } from "./triggers";

export interface DirectorResult {
  emote: EmotePlay | null;
  gameEvents: PetEvent[];
}

export class Director {
  private cooldown = 0;
  private emotionTimer = 4;
  private lastShake = 0;
  suppressEmotes = false;

  constructor(
    private readonly animator: Animator,
    private readonly games: MiniGame[],
  ) {}

  tick(
    dt: number,
    state: GameState,
    pack: PersonalityPack,
    events: PetEvent[],
    now: number,
  ): DirectorResult {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.emotionTimer -= dt;

    const game = this.games.find((g) => g.active());
    const gameEvents: PetEvent[] = game ? game.tick(dt) : [];
    const all = [...events, ...gameEvents];
    if (this.suppressEmotes) {
      return { emote: null, gameEvents };
    }

    let play: EmotePlay | null = null;
    let selectedEvent: PetEventKind | null = null;

    for (const e of all) {
      if ((e.kind === "shake" || e.kind === "loudNoise") && now - this.lastShake > 400) {
        this.lastShake = now;
        play = { id: "startled" };
        selectedEvent = e.kind;
        this.cooldown = 1.2;
      } else if (e.kind === "boot") {
        this.toggleGame("boopSpark");
        play = { id: "look", lookY: -0.2 };
        selectedEvent = e.kind;
        this.cooldown = 0.6;
      } else if (e.kind === "pwr") {
        play = { id: "look", lookX: -0.7, lookY: 0.1 };
        selectedEvent = e.kind;
        this.cooldown = 0.5;
      } else if (e.kind === "touch" && !game) {
        play =
          state.emotion === "JOYFUL" ||
          state.emotion === "INTIMATE" ||
          state.stats.social > 60
            ? { id: "hearts" }
            : {
                id: "look",
                lookX: ((e.x ?? 184) / 184 - 1) * 0.8,
                lookY: ((e.y ?? 200) / 224 - 1) * 0.5,
              };
        selectedEvent = e.kind;
        this.cooldown = 0.8;
      } else if (e.kind === "tilt") {
        play = {
          id: "look",
          lookX: e.x ?? 0,
          lookY: e.y ?? 0,
        };
        selectedEvent = e.kind;
        this.cooldown = 0.45;
      } else if (e.kind === "chargeStart") {
        play = { id: "charged" };
        selectedEvent = e.kind;
        this.cooldown = 1.4;
      } else if (e.kind === "lowBattery") {
        play = { id: "lowBattery" };
        selectedEvent = e.kind;
        this.cooldown = 2;
      } else if (e.kind === "gameHit") {
        play = { id: "happyCrescents" };
        selectedEvent = e.kind;
        this.cooldown = 0.7;
      } else if (e.kind === "gameMiss") {
        play = { id: "annoyed" };
        selectedEvent = e.kind;
        this.cooldown = 0.7;
      } else if (e.kind === "gameStart") {
        play = { id: "look", lookY: -0.25 };
        selectedEvent = e.kind;
      }
    }

    if (play && selectedEvent) {
      const trigger = triggerForEvent(selectedEvent);
      const mappedTriggerEmote = trigger && pack.triggerEmotes?.[trigger];
      const state =
        pack.eventStateEmotes?.[selectedEvent] ??
        (mappedTriggerEmote
          ? pack.emoteStateFor?.(mappedTriggerEmote) ?? mappedTriggerEmote
          : undefined);
      if (state) play = { id: state };
    }

    if (!play && this.cooldown <= 0 && this.emotionTimer <= 0) {
      this.emotionTimer = 8 + Math.random() * 10;
      play = pickEmotionEmote(state.emotion, pack);
      this.cooldown = 2.5;
    }

    if (play) this.animator.play(play);
    return { emote: play, gameEvents };
  }

  toggleGame(id: string): boolean {
    const g = this.games.find((x) => x.id === id);
    if (!g) return false;
    if (g.active()) {
      g.stop();
      return false;
    }
    for (const other of this.games) other.stop();
    g.start();
    return true;
  }

  activeGame(): MiniGame | undefined {
    return this.games.find((g) => g.active());
  }
}

function pickEmotionEmote(emotion: GameState["emotion"], pack: PersonalityPack): EmotePlay {
  const list = pack.emotionEmotes[emotion] ?? [{ id: "look" as EmoteId, weight: 1 }];
  const total = list.reduce((s, x) => s + x.weight, 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.weight;
    if (r <= 0) return { id: item.id };
  }
  return { id: list[0].id };
}
