"use client";

import { MILESTONES, type Milestone } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { CharacterFace } from "@/entities/pet/CharacterFace";
import { LEAD } from "@/entities/pet/useCharacter";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "@/shared/lib/formatLength";
import { Dialog, dialogStyles } from "@/shared/ui/Dialog";
import { growthNotice, type GrowthEvent } from "./growthEvent";
import styles from "./GrowthFeedback.module.css";

/**
 * 마디가 늘었을 때의 알림. 화면 읽기에는 자란 길이를 알리고, 큰 목표(버스, 고래)를 넘으면 축하 창을 연다. 작은 목표는 쪽지 아래 한 줄이 맡는다.
 * 축하 창은 부모가 열어도 된다고 할 때(canCelebrate, 쪽지를 편 뒤) 열고, 스스로 닫히지 않고 사용자가 닫는다. 기록 뒤 한 번에 뜨는 창은 이것 하나다.
 * 알림과 축하는 이 탭에서 기록했을 때만 한다. 다른 탭의 기록은 그 탭에서 이미 축하했다.
 */
export function GrowthFeedback({ growth, canCelebrate = true }: { growth: GrowthEvent | null; canCelebrate?: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  // 닫은 사건 번호만 상태로 둔다. 새 사건이 오면 저절로 다시 열린다
  const [closed, setClosed] = useState(0);
  const lastAdded = useAppStore((s) => s.lastAddedSegmentId);
  const seq = growth?.seq ?? 0;
  const { mine, big } = growthNotice(growth, lastAdded);
  const celebrate = mine !== null && big !== null && canCelebrate && closed !== seq;

  return (
    <>
      <p className={styles.srOnly} role="status">
        {growth && <span key={growth.seq}>{t("today.grew", { length: formatLength(growth.grewCm, locale) })}</span>}
      </p>
      {celebrate && <Celebration key={mine.seq} event={mine} reached={big} onClose={() => setClosed(mine.seq)} />}
    </>
  );
}

/** 큰 목표 축하 창. 후미의 최고야 얼굴, 지금 허리, 넘은 목표, 다음 목표 한 줄, "고마워" 하나 */
function Celebration({ event, reached, onClose }: { event: GrowthEvent; reached: Milestone; onClose: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const next = MILESTONES[MILESTONES.findIndex((m) => m.id === reached.id) + 1];
  const art = (
    <>
      <CharacterFace character={LEAD} size={72} expression="great" />
      <span className={styles.reached}>{t("celebrate.reached", { length: formatLength(event.lengthCm, locale) })}</span>
    </>
  );
  const lead = next ? t("road.next", { id: next.id, remaining: formatLength(next.cm - event.lengthCm, locale) }) : t("celebrate.last");
  return (
    <Dialog title={t("celebrate.title", { name: t(`milestone.${reached.id}`) })} lead={lead} art={art} centered className={styles.pop} onClose={onClose}>
      <button type="button" className={dialogStyles.primary} autoFocus onClick={onClose}>
        {t("celebrate.thanks")}
      </button>
    </Dialog>
  );
}
