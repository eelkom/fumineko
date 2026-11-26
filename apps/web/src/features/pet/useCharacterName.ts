import { useTranslations } from "next-intl";
import { useCharacter } from "./useCharacter";

/** 문구에 넣을 캐릭터 이름. 고른 캐릭터의 언어별 이름이다. 문구에 이름을 박지 않고 이 값을 {name}에 넣는다 */
export function useCharacterName(): string {
  const t = useTranslations("character");
  return t(useCharacter());
}
