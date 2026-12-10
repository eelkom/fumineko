import type { CharacterId } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { LEAD } from "./useCharacter";

/**
 * 문구에 넣을 캐릭터 이름. 이름은 정해져 있어 언어별 이름만 쓴다. 예전에 지어 준 이름이 저장돼 있어도 쓰지 않는다.
 * 문구에 이름을 박지 않고 이 값을 {name}에 넣는다.
 */
function useNameOf(character: CharacterId): string {
  const t = useTranslations("character");
  return t(character);
}

/** 답장을 쓰고 서명하는 후미의 이름. 짝꿍을 골랐어도 봉투는 후미에게 가고 편지는 후미가 쓴다 */
export const useCharacterName = (): string => useNameOf(LEAD);

/** 짝꿍의 이름. 짝꿍이 없으면 null */
export function useCompanionName(companion: CharacterId | null): string | null {
  const t = useTranslations("character");
  return companion ? t(companion) : null;
}
