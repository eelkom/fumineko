"use client";

import { lengthCm, MILESTONES, milestoneProgress, type Milestone } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useId, useMemo, type ReactNode } from "react";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { LEAD } from "@/entities/pet/useCharacter";
import { formatLength } from "@/shared/lib/formatLength";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Road.module.css";

/**
 * 사물 그림(갈색 선, 높이 28). 연필과 바게트는 확정 시안의 모양과 색이고, 아직 시안이 없는 사물은 크림색이다.
 * 실제 길이 비율이 아니라 같은 간격으로 늘어놓는다.
 */
const THINGS: Record<Milestone["id"], { viewBox: string; body: ReactNode }> = {
  pencil: {
    viewBox: "-1 -6 42 28",
    body: (
      <>
        <rect x="4" y="4" width="28" height="8" fill="var(--color-mood-4)" />
        <path d="M32 4 L40 8 L32 12 Z" />
        <rect x="0" y="4" width="4" height="8" fill="var(--color-mood-5)" />
      </>
    ),
  },
  baguette: {
    viewBox: "-1 -6 56 28",
    body: (
      <>
        <path d="M0 9 C0 3 46 1 50 5 C54 9 6 15 0 9 Z" fill="#E8C68E" />
        <path d="M14 5 l4 4 M25 4 l4 4 M36 4 l4 4" fill="none" />
      </>
    ),
  },
  sofa: {
    viewBox: "0 0 40 28",
    body: (
      <>
        <path d="M8 10 H32 V16 H8 Z" />
        <path d="M4 14 H36 V22 H4 Z M4 14 V12 H8 M36 14 V12 H32 M7 22 V25 M33 22 V25" />
      </>
    ),
  },
  car: {
    viewBox: "0 0 40 28",
    body: (
      <>
        <path d="M3 20 V15 L9 14 L14 8 H26 L31 14 L37 15 V20 Z" />
        <circle cx="11" cy="21" r="3" />
        <circle cx="29" cy="21" r="3" />
      </>
    ),
  },
  bus: {
    viewBox: "0 0 40 28",
    body: (
      <>
        <path d="M3 6 H37 V21 H3 Z" />
        <path d="M7 10 H13 V14 H7 Z M17 10 H23 V14 H17 Z M27 10 H33 V14 H27 Z" />
        <circle cx="10" cy="22" r="2.5" />
        <circle cx="30" cy="22" r="2.5" />
      </>
    ),
  },
  whale: {
    viewBox: "0 0 40 28",
    body: (
      <>
        <path d="M4 16 C4 9 14 7 22 9 C28 11 30 15 31 17 L37 12 L36 20 L31 19 C29 23 20 24 13 23 C7 22 4 20 4 16 Z" />
        <circle cx="11" cy="14" r="1" />
      </>
    ),
  },
};

/**
 * 지나온 길. 크림 바탕 위 갈색 땅 선 하나에 허리가 넘은 사물을 같은 간격으로 늘어놓고, 발자취 점선 끝 지금 자리에 후미 머리를 둔다.
 * 다음에 만날 사물은 길 오른쪽 끝에 흐린 윤곽으로 보인다. 이름과 거리는 아래 문장이 말하므로 화면 읽기에는 꾸밈이다.
 * 아래에 지금 길이와 다음에 만날 사물까지의 거리를 재촉하지 않는 말로 쓴다.
 */
export function Road() {
  const t = useTranslations();
  const locale = useLocale();
  const character = LEAD;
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
      <div className={styles.ground} data-ahead={next ? "" : undefined}>
        <ol className={styles.line} aria-label={t("road.label")}>
          {passed.map((m) => (
            <li key={m.id} className={styles.thing}>
              <svg viewBox={THINGS[m.id].viewBox} role="img" aria-label={t(`milestone.${m.id}`)}>
                {THINGS[m.id].body}
              </svg>
            </li>
          ))}
          <li>
            <span role="img" aria-label={t("road.here")}>
              <CharacterFace character={character} size={40} />
            </span>
          </li>
        </ol>
        {next && (
          <svg className={styles.ahead} viewBox={THINGS[next.id].viewBox} aria-hidden="true" data-next={next.id}>
            {THINGS[next.id].body}
          </svg>
        )}
      </div>
      <p className={styles.now}>{t("road.now", { length: formatLength(cm, locale) })}</p>
      <p className={styles.next}>
        {next ? t("road.next", { id: next.id, remaining: formatLength(remainingCm, locale) }) : t("road.done")}
      </p>
    </section>
  );
}
