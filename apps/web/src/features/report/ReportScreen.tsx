"use client";

import { localDateToDate } from "@fumineko/domain";
import { useFormatter, useTranslations } from "next-intl";
import { useAppStore } from "@/store/AppStoreProvider";
import { useSearchParams } from "next/navigation";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { readReportView, REPORT_VIEW_PARAM, type ReportView } from "@/shared/appPaths";
import { TopBar } from "@/shared/TopBar";
import { MonthlyCard } from "./MonthlyCard";
import { WeeklyCard } from "./WeeklyCard";
import styles from "./Report.module.css";

const VIEWS: readonly ReportView[] = ["month", "week"];

/** 탭 사이를 옮기는 키가 가리키는 다음 탭. 옮기는 키가 아니면 undefined */
function nextTabIndex(key: string, current: number): number | undefined {
  const n = VIEWS.length;
  if (key === "ArrowRight") return (current + 1) % n;
  if (key === "ArrowLeft") return (current + n - 1) % n;
  if (key === "Home") return 0;
  if (key === "End") return n - 1;
  return undefined;
}

/**
 * 돌아보기. 저장소를 다 읽은 뒤(AppStoreProvider 안)에만 그려진다.
 * 월간과 주간은 밑줄 탭이고 월간이 기본이다. 보기는 주소(`?view=week`)를 따른다. 탭을 바꾸면 주소만 고쳐 뒤로 가기가 쌓이지 않고,
 * 내비의 돌아보기 링크처럼 밖에서 주소가 바뀌면 보기도 따라간다.
 */
export function ReportScreen() {
  const t = useTranslations("report");
  const format = useFormatter();
  const today = useAppStore((s) => s.today);
  const urlView = readReportView(useSearchParams().get(REPORT_VIEW_PARAM));
  const [view, setView] = useState<ReportView>(urlView);
  // 주소의 보기가 바뀌면 화면도 맞춘다(렌더 중 맞추기, effect 없이)
  const [seenUrlView, setSeenUrlView] = useState(urlView);
  if (urlView !== seenUrlView) {
    setSeenUrlView(urlView);
    setView(urlView);
  }
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();

  const choose = (next: ReportView) => {
    setView(next);
    const url = new URL(window.location.href);
    if (next === "week") url.searchParams.set(REPORT_VIEW_PARAM, "week");
    else url.searchParams.delete(REPORT_VIEW_PARAM);
    // state를 null로 넘겨야 Next 라우터가 새 주소를 알고 useSearchParams가 따라온다
    window.history.replaceState(null, "", url);
  };
  // 좌우 화살표, Home, End로 옮기면 바로 바뀐다
  const onKeyDown = (e: KeyboardEvent) => {
    const next = nextTabIndex(e.key, VIEWS.indexOf(view));
    const target = next === undefined ? undefined : VIEWS[next];
    if (next === undefined || target === undefined) return;
    e.preventDefault();
    choose(target);
    tabs.current[next]?.focus();
  };

  return (
    <div className={styles.page}>
      <TopBar title={format.dateTime(localDateToDate(today), { month: "long", day: "numeric", weekday: "long" })} heading={false} />
      <h1 className={styles.pageTitle}>{t("title")}</h1>
      <div role="tablist" aria-label={t("title")} className={styles.tabs} onKeyDown={onKeyDown}>
        {VIEWS.map((v, i) => (
          <button
            key={v}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${v}`}
            aria-selected={view === v}
            aria-controls={`${baseId}-panel`}
            tabIndex={view === v ? 0 : -1}
            className={styles.tab}
            onClick={() => choose(v)}
          >
            {t(v === "week" ? "tabWeek" : "tabMonth")}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${view}`}>
        {view === "month" ? <MonthlyCard /> : <WeeklyCard />}
      </div>
    </div>
  );
}
