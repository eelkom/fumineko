import { currentCompanion, DEFAULT_CHARACTER, type CharacterId, type FriendId } from "@fumineko/domain";
import { useAppStore } from "@/store/AppStoreProvider";

/** 편지를 쓰고 서명하며 마디가 붙어 긴 몸으로 자라는 주인공. 짝꿍과 상관없이 늘 후미다 */
export const LEAD: CharacterId = DEFAULT_CHARACTER;

/** 후미 곁(무대 담장 위)에 사는 짝꿍. 고르지 않았으면 null */
export const useCompanion = (): FriendId | null => useAppStore((s) => currentCompanion(s.profiles));
