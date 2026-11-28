import { petName, type CharacterId } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useAppStore } from "@/store/AppStoreProvider";
import { useCharacter } from "./useCharacter";

/**
 * 문구에 넣을 그 캐릭터의 이름. 사용자가 지어 준 이름이 있으면 그 이름, 없으면 언어별 이름이다.
 * 문구에 이름을 박지 않고 이 값을 {name}에 넣는다. 지어 준 이름은 개인 정보라 분석과 오류 보고로 보내지 않는다.
 */
function useNameOf(character: CharacterId): string {
  const t = useTranslations("character");
  const custom = useAppStore((s) => petName(s.profiles, character));
  return custom ?? t(character);
}

/** 함께 지내는 캐릭터의 이름 */
export const useCharacterName = (): string => useNameOf(useCharacter());

/** 답장을 쓰는 후미의 이름. 짝꿍을 골랐어도 봉투는 후미에게 가고 편지는 후미가 쓴다 */
export const useFumiName = (): string => useNameOf("fumi");
