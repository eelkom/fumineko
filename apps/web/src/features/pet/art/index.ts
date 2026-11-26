import type { CharacterId } from "@nobinobi/domain";
import { fumi } from "./fumi";
import { hanko } from "./hanko";
import { maki } from "./maki";
import { shiori } from "./shiori";
import type { CharacterArt } from "./types";

/** 캐릭터 id마다 그림. 도메인의 CHARACTERS와 키가 같아 하나를 더하면 타입 검사가 여기를 가리킨다 */
export const CHARACTER_ART: Record<CharacterId, CharacterArt> = { fumi, maki, hanko, shiori };
export type { CharacterArt } from "./types";
