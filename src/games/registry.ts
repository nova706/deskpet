import { BoopSparkGame } from "./boopSpark";
import type { MiniGame } from "./types";

export function createGames(): MiniGame[] {
  return [new BoopSparkGame()];
}

export function gameById(games: MiniGame[], id: string): MiniGame | undefined {
  return games.find((g) => g.id === id);
}
