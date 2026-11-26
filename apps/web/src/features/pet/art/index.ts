import type { CharacterId } from "@fumineko/domain";
import { fumi } from "./fumi";
import { pote } from "./pote";
import { soba } from "./soba";
import { yuzu } from "./yuzu";
import type { CharacterArt } from "./types";

/** 캐릭터 id마다 그림. 도메인의 CHARACTERS와 키가 같아 하나를 더하면 타입 검사가 여기를 가리킨다 */
export const CHARACTER_ART: Record<CharacterId, CharacterArt> = { fumi, soba, pote, yuzu };
export type { CharacterArt } from "./types";
