"use client";

import { pickRecall, type LocalDate } from "@nobinobi/domain";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "@/features/pet/useReducedMotion";
import { useAppStore } from "@/store/AppStoreProvider";
import { EntryPanel } from "./EntryPanel";
import { GrowthFeedback } from "./GrowthFeedback";
import { useGrowthEvent } from "./growthEvent";
import { GrowthLine } from "./GrowthLine";
import { PetStage, type DateFocus } from "./PetStage";
import { RecallCard } from "./RecallCard";
import { TodayHeader } from "./TodayHeader";
import styles from "./Today.module.css";

/**
 * 오늘 화면. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다.
 * initialFocusDate를 받으면(마이페이지 기록 목록에서 온 경우) 처음부터 그날 마디를 고른다.
 */
export function TodayScreen({ initialFocusDate }: { initialFocusDate?: LocalDate | undefined } = {}) {
  const t = useTranslations("app");
  const segments = useAppStore((s) => s.segments);
  const growth = useGrowthEvent(segments);
  // 그날로 가라는 요청. 같은 날을 다시 눌러도 다시 가도록 번호를 붙인다
  const [focus, setFocus] = useState<DateFocus | null>(initialFocusDate ? { date: initialFocusDate, seq: 1 } : null);
  const stage = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const focusDate = (date: LocalDate) => {
    setFocus((f) => ({ date, seq: (f?.seq ?? 0) + 1 }));
    stage.current?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  };
  // 처음부터 고를 날이 있으면 무대가 보이게 한 번 내린다(화면을 그린 뒤라 effect에서)
  useEffect(() => {
    if (initialFocusDate) stage.current?.scrollIntoView({ block: "center" });
  }, [initialFocusDate]);
  const entries = useAppStore((s) => s.entries);
  const today = useAppStore((s) => s.today);
  const recall = useMemo(() => pickRecall(entries, today), [entries, today]);
  return (
    <div className={styles.screen}>
      <TodayHeader onFocusDate={focusDate} />
      <PetStage ref={stage} growth={growth} focus={focus} />
      <GrowthLine />
      <EntryPanel />
      {recall && <RecallCard recall={recall} onFocusDate={focusDate} />}
      <p className={styles.storageNote}>{t("browserOnly")}</p>
      <GrowthFeedback growth={growth} />
    </div>
  );
}
