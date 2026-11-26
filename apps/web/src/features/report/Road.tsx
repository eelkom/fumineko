"use client";

import { lengthCm, MILESTONES, milestoneProgress, type Milestone } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, type ReactNode } from "react";
import { CharacterFace } from "@/features/pet/CharacterFace";
import { useCharacter } from "@/features/pet/useCharacter";
import { formatLength } from "@/shared/formatLength";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Road.module.css";

/** 사물 그림(40×28, 갈색 선, 크기는 Road.module.css의 .thing svg와 함께 바뀐다). 실제 길이 비율이 아니라 같은 간격으로 늘어놓는다 */
const THINGS: Record<Milestone["id"], ReactNode> = {
  pencil: (
    <>
      <path d="M4 14 L10 10 H34 V18 H10 Z" />
      <path d="M10 10 V18 M30 10 V18" />
    </>
  ),
  baguette: (
    <>
      <path d="M4 18 C4 12 12 9 22 9 C32 9 36 12 36 15 C36 19 28 21 18 21 C10 21 4 21 4 18 Z" />
      <path d="M12 12 L15 17 M19 11 L22 17 M26 11 L29 16" />
    </>
  ),
  sofa: (
    <>
      <path d="M8 10 H32 V16 H8 Z" />
      <path d="M4 14 H36 V22 H4 Z M4 14 V12 H8 M36 14 V12 H32 M7 22 V25 M33 22 V25" />
    </>
  ),
  car: (
    <>
      <path d="M3 20 V15 L9 14 L14 8 H26 L31 14 L37 15 V20 Z" />
      <circle cx="11" cy="21" r="3" />
      <circle cx="29" cy="21" r="3" />
    </>
  ),
  bus: (
    <>
      <path d="M3 6 H37 V21 H3 Z" />
      <path d="M7 10 H13 V14 H7 Z M17 10 H23 V14 H17 Z M27 10 H33 V14 H27 Z" />
      <circle cx="10" cy="22" r="2.5" />
      <circle cx="30" cy="22" r="2.5" />
    </>
  ),
  whale: (
    <>
      <path d="M4 16 C4 9 14 7 22 9 C28 11 30 15 31 17 L37 12 L36 20 L31 19 C29 23 20 24 13 23 C7 22 4 20 4 16 Z" />
      <circle cx="11" cy="14" r="1" />
    </>
  ),
};

/**
 * 지나온 길. 허리가 넘은 사물을 같은 간격으로 늘어놓고 지금 자리에 후미 머리를 둔다. 머리 오른쪽(앞으로 만날 것)은 그리지 않는다.
 * 아래에 지금 길이와 다음에 만날 사물까지의 거리를 재촉하지 않는 말로 쓴다.
 */
export function Road() {
  const t = useTranslations();
  const locale = useLocale();
  const character = useCharacter();
  const segments = useAppStore((s) => s.segments);
  const cm = useMemo(() => lengthCm(segments), [segments]);
  const { next, remainingCm } = milestoneProgress(cm);
  // MILESTONES는 짧은 것부터 긴 것 순이라 넘은 사물이 왼쪽부터 놓인다
  const titleId = useId();
  const passed = MILESTONES.filter((m) => m.cm <= cm);

  return (
    <section className={styles.road} aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.title}>
        {t("road.title")}
      </h3>
      <ol className={styles.line} aria-label={t("road.label")}>
        {passed.map((m) => (
          <li key={m.id} className={styles.thing}>
            <svg viewBox="0 0 40 28" role="img" aria-label={t(`milestone.${m.id}`)}>
              {THINGS[m.id]}
            </svg>
          </li>
        ))}
        <li>
          <span role="img" aria-label={t("road.here")}>
            <CharacterFace character={character} size={40} />
          </span>
        </li>
      </ol>
      <p className={styles.now}>{t("road.now", { length: formatLength(cm, locale) })}</p>
      <p className={styles.next}>
        {next ? t("road.next", { id: next.id, remaining: formatLength(remainingCm, locale) }) : t("road.done")}
      </p>
    </section>
  );
}
