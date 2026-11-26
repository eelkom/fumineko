import { currentCharacter, type CharacterId } from "@fumineko/domain";
import { useAppStore } from "@/store/AppStoreProvider";

/** 함께 지내는 캐릭터. 고른 적이 없으면 후미 */
export const useCharacter = (): CharacterId => useAppStore((s) => currentCharacter(s.profiles));
