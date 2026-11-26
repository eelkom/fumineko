import { currentCharacter, type CharacterId } from "@fumineko/domain";
import { useAppStore } from "@/store/AppStoreProvider";
import { CHARACTER_ART } from "./art/index";

/** 함께 지내는 캐릭터. 고른 적이 없으면 후미 */
export const useCharacter = (): CharacterId => useAppStore((s) => currentCharacter(s.profiles));

/** 함께 지내는 캐릭터의 털색. 캐릭터 그림 밖에서 그 캐릭터 몸의 일부(다리, 앞발)를 그릴 때 쓴다 */
export const useCoatColor = (): string => CHARACTER_ART[useCharacter()].coat.base;
