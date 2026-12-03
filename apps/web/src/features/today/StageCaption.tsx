"use client";

import type { Milestone } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Stamp } from "@/entities/stamp/Stamp";
import styles from "./Today.module.css";

/** 오늘 변화 문장이 무엇을 말하는지. 작은 목표를 넘은 기록 직후, 보낸 뒤, 쉬는 날, 보내기 전 순서로 앞의 것이 이긴다 */
export type TodayChange = { kind: "milestone"; milestone: Milestone } | { kind: "after" | "rest" | "before" };

/**
 * 무대 액자 아래 캡션 한 줄. 왼쪽은 선물 우표, 지금 허리 길이, 오늘 변화 문장이고 오른쪽(end)에 지나온 마디 띠가 온다.
 * 길이를 문장으로 다시 말하지 않는다. 늘어난 만큼(burst)은 길이 옆에 잠깐 떴다 사라진다.
 * 마디가 늘면(grewKey가 바뀌면) 길이 숫자가 올라오고 오늘 변화 문장이 같은 순간 나타난다(디자인 기준 9절 패턴 4)
 */
export function StageCaption({ length, burst, change, end, grewKey }: { length: string; burst: ReactNode; change: TodayChange; end?: ReactNode; grewKey?: number | undefined }) {
  // 마디가 한 번이라도 늘었을 때만(사건 번호는 1부터) 모션을 단다
  const grew = grewKey !== undefined && grewKey > 0 ? "" : undefined;
  const t = useTranslations();
  const sentence = change.kind === "milestone" ? t("today.change.milestone", { name: t(`milestone.${change.milestone.id}`) }) : t(`today.change.${change.kind}`);
  return (
    <div className={styles.caption}>
      <p className={styles.captionText}>
        <Stamp kind="gift" size="M" className={styles.captionStamp} />
        <b key={`length-${grewKey ?? 0}`} className={styles.captionLength} data-grew={grew}>
          {length}
        </b>
        {burst}
        <span key={`change-${grewKey ?? 0}`} className={styles.captionChange} data-grew={grew}>
          {sentence}
        </span>
      </p>
      {end}
    </div>
  );
}
