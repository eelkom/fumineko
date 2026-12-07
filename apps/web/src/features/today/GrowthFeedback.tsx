"use client";

import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { growthHaptic } from "@/platform/haptics";
import { reportError } from "@/platform/reportError";
import { formatLength } from "@/shared/lib/formatLength";
import { growthNotice, type GrowthEvent } from "./growthEvent";
import styles from "./GrowthFeedback.module.css";

/** 큰 목표 축하 창. 드물게 열리므로 첫 진입 번들에 넣지 않고, 큰 목표를 넘은 순간(쪽지를 펴기 전) 미리 받아 둔다 */
const loadCelebration = () => import("./Celebration");
const Celebration = dynamic(loadCelebration, { ssr: false });

/**
 * 마디가 늘었을 때의 알림. 화면 읽기에는 자란 길이를 알리고, 큰 목표(버스, 고래)를 넘으면 축하 창을 연다. 작은 목표는 쪽지 아래 한 줄이 맡는다.
 * 축하 창은 부모가 열어도 된다고 할 때(canCelebrate, 쪽지를 편 뒤) 열고, 스스로 닫히지 않고 사용자가 닫는다. 기록 뒤 한 번에 뜨는 창은 이것 하나다.
 * 앱에서는 이 탭의 기록으로 마디가 자란 순간 한 번 진동한다(웹 빌드는 빈 모듈이라 울리지 않는다).
 * 진동, 알림과 축하는 이 탭에서 기록했을 때만 한다. 다른 탭의 기록은 그 탭에서 이미 축하했다.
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
  const reachedBig = mine !== null && big !== null;
  const mineSeq = mine?.seq ?? 0;
  useEffect(() => {
    if (mineSeq) growthHaptic();
  }, [mineSeq]);
  useEffect(() => {
    if (reachedBig) loadCelebration().catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))));
  }, [reachedBig]);

  return (
    <>
      <p className={styles.srOnly} role="status">
        {growth && <span key={growth.seq}>{t("today.grew", { length: formatLength(growth.grewCm, locale) })}</span>}
      </p>
      {celebrate && <Celebration key={mine.seq} event={mine} reached={big} onClose={() => setClosed(mine.seq)} />}
    </>
  );
}
