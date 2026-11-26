"use client";

import type { LocalDate } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { recall, remember } from "@/platform/deviceMemory";
import { HelpLines } from "@/shared/HelpLines";
import styles from "./Help.module.css";

const KEY = "hard-days-nudged";

/**
 * 힘들어를 며칠 이어 고르면 한 번 부드럽게 알리는 한 줄. 같은 구간(runStart가 같음)에는 다시 알리지 않는다.
 * 알린 구간은 이 기기에만 기억한다. 누르면 연락할 곳을 그 자리에서 펼친다.
 * 오늘 화면은 저장소를 다 읽은 뒤 브라우저에서만 그려지므로(서버는 스켈레톤만 그린다) 처음 그릴 때 기기 기억을 읽는다.
 * 그 판단을 들고 있어 기억을 쓴 뒤에도 지금 화면에서는 그대로 보인다. 날짜가 바뀌어 구간이 달라지면 부모가 key로 다시 만든다.
 */
export function HardDaysNudge({ runStart }: { runStart: LocalDate }) {
  const t = useTranslations("help");
  const [show] = useState(() => typeof window !== "undefined" && recall(KEY) !== runStart);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (show) remember(KEY, runStart);
  }, [show, runStart]);
  if (!show) return null;
  return (
    <div className={styles.nudge}>
      <p className={styles.guide}>{t("nudge")}</p>
      {open ? (
        <HelpLines />
      ) : (
        <button type="button" className={styles.more} onClick={() => setOpen(true)}>
          {t("show")}
        </button>
      )}
    </div>
  );
}
