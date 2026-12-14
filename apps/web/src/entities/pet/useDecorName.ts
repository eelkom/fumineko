"use client";

import { slotOf, type DecorPick, type YardTheme } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import type { DecorItem } from "./decorArt";

/** 옷과 마당 테마의 이름(방울 모자, 눈 오는 마당) */
export function useDecorName(): (item: DecorPick) => string {
  const t = useTranslations("yard.decorate");
  return (item) => (slotOf(item) === "yard" ? t(`themes.${item as YardTheme}`) : t(`items.${item as DecorItem}`));
}

/** 옷과 마당 이름을 그 언어의 쉼표로 잇는다(방울 모자, 눈 오는 마당). Intl.ListFormat은 한국어에서 쉼표 없이 띄어 써서 문구의 구분자를 쓴다 */
export function useDecorList(): (items: readonly DecorPick[]) => string {
  const name = useDecorName();
  const t = useTranslations("yard.decorate");
  return (items) => items.map(name).join(t("join"));
}
