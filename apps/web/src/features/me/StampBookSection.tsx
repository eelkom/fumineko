"use client";

// 동기화 스키마(zod)까지 싣지 않도록 우표첩 진열표만 가져온다
import { isFreeStampItem, STAMP_BOOK_SHELF, type StampBookItem } from "@fumineko/contracts/stampBook";
import { appNoticeRequested, canAskAppNotice, seasonOf, type Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Stamp } from "@/entities/stamp/Stamp";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import type { AppNoticeWish } from "@/store/appStore";
import styles from "./Me.module.css";

type LockedItem = Exclude<StampBookItem, "season">;

const LABEL: Record<LockedItem, string> = {
  moodSet: "me.stampMoodSet",
  pastSeasons: "me.stampPastSeasons",
  postmarks: "me.stampPostmarks",
  seasonOutfits: "me.stampSeasonOutfits",
};

/** 잠긴 칸마다 분석 이벤트에 남기는 "가장 기대하는 것" 값 */
export const STAMP_WISH: Record<LockedItem, Exclude<AppNoticeWish, "none">> = {
  moodSet: "mood_set",
  pastSeasons: "past_seasons",
  postmarks: "postmarks",
  seasonOutfits: "season_outfits",
};

/** 이번 계절 칸에 보이는 우표. 확정 디자인의 우표첩 첫 칸은 좋아 우표다 */
const SEASON_STAMP_MOOD: Mood = 4;

const LOCKED_ITEMS = STAMP_BOOK_SHELF.filter((item): item is LockedItem => !isFreeStampItem(item));

/**
 * 잠긴 후미 우표첩 진열. 이번 계절 우표는 모두에게 열려 있고 나머지는 잠긴 채 늘 보인다.
 * 웹에는 결제도 가격도 없고 "앱 나오면 알려 주세요" 신청만 받는다. 힘든 날에는 신청 칸을 접는다
 */
export function StampBookSection() {
  const t = useTranslations();
  const today = useAppStore((s) => s.today);
  const canAsk = useAppStore((s) => canAskAppNotice(s.entries, s.today));
  const season = t(`me.seasons.${seasonOf(today)}`);
  return (
    <section className={styles.section} aria-labelledby="me-stamp-book">
      <h2 id="me-stamp-book" className={styles.heading}>
        {t("me.stampBook")}
      </h2>
      <ul className={styles.shelf}>
        {STAMP_BOOK_SHELF.map((item) => {
          const locked = !isFreeStampItem(item);
          return (
            <li key={item} className={styles.shelfItem} data-locked={locked ? "" : undefined}>
              {locked ? (
                <span className={styles.shelfLocked}>
                  <Lock />
                </span>
              ) : (
                <Stamp kind={SEASON_STAMP_MOOD} size="L" className={styles.shelfStamp} />
              )}
              <span>{item === "season" ? t("me.stampSeason", { season }) : t(LABEL[item])}</span>
              <span className={styles.muted}>{locked ? t("me.stampLocked") : t("me.stampFree")}</span>
            </li>
          );
        })}
      </ul>
      <p className={styles.muted}>{t("me.stampBookHint", { season })}</p>
      <p className={styles.stampBookFree}>{t("me.stampBookFree")}</p>
      {canAsk && <AppNoticeRequest />}
    </section>
  );
}

/** 앱 알림 신청 칸. 신청이 약속하는 것, 가장 기대하는 것 하나(건너뛸 수 있음), 신청 버튼 */
function AppNoticeRequest() {
  const t = useTranslations();
  const requested = useAppStore((s) => appNoticeRequested(s.profiles));
  const request = useAppStore((s) => s.requestAppNotice);
  const [wish, setWish] = useState<AppNoticeWish>("none");
  const [busy, setBusy] = useState(false);
  if (requested) {
    return (
      <p className={styles.muted} role="status">
        {t("me.appNoticeDone")}
      </p>
    );
  }
  const askAppNotice = () => {
    if (busy) return;
    setBusy(true);
    request(wish)
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      .finally(() => setBusy(false));
  };
  return (
    <>
      <p className={styles.muted}>{t("me.appNoticePromise")}</p>
      <fieldset className={styles.wish}>
        <legend>{t("me.appNoticeWish")}</legend>
        {LOCKED_ITEMS.map((item) => (
          <label key={item} className={styles.wishOption}>
            <input type="radio" name="app-notice-wish" value={STAMP_WISH[item]} checked={wish === STAMP_WISH[item]} onChange={() => setWish(STAMP_WISH[item])} />
            {t(LABEL[item])}
          </label>
        ))}
      </fieldset>
      <button type="button" className={styles.noticeButton} aria-disabled={busy || undefined} onClick={askAppNotice}>
        {t("me.appNotice")}
      </button>
    </>
  );
}

function Lock() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11 V8 a4 4 0 0 1 8 0 V11" />
    </svg>
  );
}
