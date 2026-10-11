import type { FaceExtra } from "../animation/facePose";
import type { PetEvent } from "../core/types";
import { DISPLAY_HEIGHT, DISPLAY_WIDTH } from "../display";
import type { GameTouch, MiniGame } from "./types";

interface Spark {
  x: number;
  y: number;
  life: number;
  max: number;
}

export class BoopSparkGame implements MiniGame {
  readonly id = "boopSpark";
  readonly label = "Boop spark";

  private running = false;
  private spawnIn = 0.4;
  private spark: Spark | null = null;

  start(): void {
    this.running = true;
    this.spawnIn = 0.25;
    this.spark = null;
  }

  stop(): void {
    this.running = false;
    this.spark = null;
  }

  active(): boolean {
    return this.running;
  }

  tick(dt: number): PetEvent[] {
    if (!this.running) return [];
    const events: PetEvent[] = [];
    if (this.spark) {
      this.spark.life -= dt;
      if (this.spark.life <= 0) {
        this.spark = null;
        this.spawnIn = 0.45 + Math.random() * 0.7;
        events.push({ kind: "gameMiss", at: 0 });
      }
    } else {
      this.spawnIn -= dt;
      if (this.spawnIn <= 0) {
        this.spark = {
          x: 0.22 + Math.random() * 0.56,
          y: 0.22 + Math.random() * 0.5,
          life: 1.35,
          max: 1.35,
        };
      }
    }
    return events;
  }

  onTouch(touch: GameTouch): PetEvent[] {
    if (!this.running || !this.spark) return [];
    const sx = this.spark.x * DISPLAY_WIDTH;
    const sy = this.spark.y * DISPLAY_HEIGHT;
    const dx = touch.x - sx;
    const dy = touch.y - sy;
    const hitR = 42;
    if (dx * dx + dy * dy <= hitR * hitR) {
      this.spark = null;
      this.spawnIn = 0.35 + Math.random() * 0.5;
      return [{ kind: "gameHit", at: 0, x: touch.x, y: touch.y }];
    }
    return [];
  }

  extras(): FaceExtra[] {
    if (!this.spark) return [];
    const t = 1 - this.spark.life / this.spark.max;
    return [
      {
        kind: "spark",
        x: this.spark.x,
        y: this.spark.y,
        t: t * 0.4,
        scale: 1.15,
      },
    ];
  }
}
