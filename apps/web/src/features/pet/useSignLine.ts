import { useTranslations } from "next-intl";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { endsWithConsonant } from "@/shared/koParticle";

/** 돌아보기 쪽지의 서명("후미가"). 이름 끝 받침에 따라 조사를 고른다 */
export function useSignLine(): string {
  const t = useTranslations("report");
  const name = useCharacterName();
  return t("sign", { name, final: endsWithConsonant(name) ? "consonant" : "other" });
}
