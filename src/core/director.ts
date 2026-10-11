import type { Animator, EmotePlay } from "../animation/animator";
import type { MiniGame } from "../games/types";
import type { PersonalityPack } from "../personality/types";
import type { EmoteId, MoodSnapshot, PetEvent } from "./types";

export interface DirectorResult {
  emote: EmotePlay | null;
  gameEvents: PetEvent[];
}

export class Director {
  private cooldown = 0;
  private moodTimer = 4;
  private wasCharging = false;
  private wasLow = false;
  private lastShake = 0;
  suppressEmotes = false;

  constructor(
    private readonly animator: Animator,
    private readonly games: MiniGame[],
  ) {}

  tick(
    dt: number,
    mood: MoodSnapshot,
    pack: PersonalityPack,
    events: PetEvent[],
    now: number,
  ): DirectorResult {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.moodTimer -= dt;

    const game = this.games.find((g) => g.active());
    const gameEvents: PetEvent[] = game ? game.tick(dt) : [];
    const all = [...events, ...gameEvents];

    if (this.suppressEmotes) {
      return { emote: null, gameEvents };
    }

    let play: EmotePlay | null = null;

    for (const e of all) {
      if (e.kind === "shake" && now - this.lastShake > 400) {
        this.lastShake = now;
        play = { id: "startled" };
        this.cooldown = 1.2;
      } else if (e.kind === "boot") {
        this.toggleGame("boopSpark");
        play = { id: "look", lookY: -0.2 };
        this.cooldown = 0.6;
      } else if (e.kind === "pwr") {
        play = { id: "look", lookX: -0.7, lookY: 0.1 };
        this.cooldown = 0.5;
      } else if (e.kind === "touch" && !game) {
        play =
          mood.id === "happy" || mood.needs.affection > 0.6
            ? { id: "hearts" }
            : {
                id: "look",
                lookX: ((e.x ?? 184) / 184 - 1) * 0.8,
                lookY: ((e.y ?? 200) / 224 - 1) * 0.5,
              };
        this.cooldown = 0.8;
      } else if (e.kind === "tilt") {
        play = {
          id: "look",
          lookX: e.x ?? 0,
          lookY: e.y ?? 0,
        };
        this.cooldown = 0.45;
      } else if (e.kind === "chargeStart") {
        play = { id: "charged" };
        this.cooldown = 1.4;
      } else if (e.kind === "lowBattery" && !this.wasLow) {
        play = { id: "lowBattery" };
        this.cooldown = 2;
      } else if (e.kind === "gameHit") {
        play = { id: "happyCrescents" };
        this.cooldown = 0.7;
      } else if (e.kind === "gameStart") {
        play = { id: "look", lookY: -0.25 };
      }
    }

    const charging = all.some((e) => e.kind === "chargeStart");
    if (charging) this.wasCharging = true;
    if (all.some((e) => e.kind === "chargeStop")) this.wasCharging = false;
    this.wasLow = mood.id === "lowPower";

    if (!play && this.cooldown <= 0 && this.moodTimer <= 0) {
      this.moodTimer = 8 + Math.random() * 10;
      play = pickMoodEmote(mood, pack);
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

function pickMoodEmote(mood: MoodSnapshot, pack: PersonalityPack): EmotePlay {
  const list = pack.moodEmotes[mood.id] ?? [{ id: "look" as EmoteId, weight: 1 }];
  const total = list.reduce((s, x) => s + x.weight, 0);
  let r = Math.random() * total;
  for (const item of list) {
    r -= item.weight;
    if (r <= 0) return { id: item.id };
  }
  return { id: list[0].id };
}
