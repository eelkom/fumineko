import { petName } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useAppStore } from "@/store/AppStoreProvider";
import { useCharacter } from "./useCharacter";

/**
 * 문구에 넣을 캐릭터 이름. 사용자가 지어 준 이름이 있으면 그 이름, 없으면 고른 캐릭터의 언어별 이름이다.
 * 문구에 이름을 박지 않고 이 값을 {name}에 넣는다. 지어 준 이름은 개인 정보라 분석과 오류 보고로 보내지 않는다.
 */
export function useCharacterName(): string {
  const t = useTranslations("character");
  const character = useCharacter();
  const custom = useAppStore((s) => petName(s.profiles, character));
  return custom ?? t(character);
}
