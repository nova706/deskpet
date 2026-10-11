import { animePack } from "./anime/style";
import { dasaiPack } from "./dasai/style";
import type { PersonalityPack } from "./types";

export const personalities: PersonalityPack[] = [dasaiPack, animePack];

export function personalityById(id: string): PersonalityPack {
  return personalities.find((p) => p.id === id) ?? dasaiPack;
}

export { dasaiPack, animePack };
export type { PersonalityPack } from "./types";
