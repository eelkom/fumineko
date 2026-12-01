"use client";

// 동기화 스키마(zod)까지 싣지 않도록 우표첩 진열표만 가져온다
import { isFreeStampItem, STAMP_BOOK_SHELF, type StampBookItem } from "@fumineko/contracts/stampBook";
import { appNoticeRequested, canAskAppNotice, seasonOf, type Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useRef, useState, type RefObject } from "react";
import { Sheet } from "@/shared/ui/Sheet";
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
/** 우표첩 머리의 열린 칸 수 */
const OPEN_COUNT = STAMP_BOOK_SHELF.filter(isFreeStampItem).length;

/**
 * 잠긴 후미 우표첩 진열. 이번 계절 우표는 모두에게 열려 있고 나머지는 잠긴 채 늘 보인다. 머리 오른쪽은 열린 칸 수다.
 * 웹에는 결제도 가격도 없고, 아래 테두리 버튼 "앱 나오면 알려 주세요"가 신청 시트를 연다. 힘든 날에는 버튼을 접는다
 */
export function StampBookSection() {
  const t = useTranslations();
  const today = useAppStore((s) => s.today);
  const canAsk = useAppStore((s) => canAskAppNotice(s.entries, s.today));
  const requested = useAppStore((s) => appNoticeRequested(s.profiles));
  const [asking, setAsking] = useState(false);
  const season = t(`me.seasons.${seasonOf(today)}`);
  const done = useRef<HTMLParagraphElement>(null);
  // 힘든 날이 되거나 신청을 마치면 시트도 닫힌다
  const sheetOpen = asking && canAsk && !requested;
  return (
    <section className={styles.section} aria-labelledby="me-stamp-book">
      <div className={styles.headingRow}>
        <h2 id="me-stamp-book" className={styles.heading}>
          {t("me.stampBook")}
        </h2>
        <span className={styles.headingCount}>{t("me.stampBookCount", { open: OPEN_COUNT, total: STAMP_BOOK_SHELF.length })}</span>
      </div>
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
              {/* 칸 이름과 열림은 화면 읽기에만 준다(시안은 그림만 진열한다) */}
              <span className={styles.srOnly}>
                <span>{item === "season" ? t("me.stampSeason", { season }) : t(LABEL[item])}</span>
                <span>{locked ? t("me.stampLocked") : t("me.stampFree")}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className={styles.muted}>{t("me.stampBookHint", { season })}</p>
      {/* 가격 자리의 무료 한 줄. 웹에는 가격이 없다 */}
      <p className={styles.muted}>{t("me.stampBookFree")}</p>
      {canAsk &&
        (requested ? (
          <p ref={done} tabIndex={-1} className={styles.muted} role="status">
            {t("me.appNoticeDone")}
          </p>
        ) : (
          <button type="button" className={styles.noticeButton} aria-haspopup="dialog" onClick={() => setAsking(true)}>
            {t("me.appNotice")}
          </button>
        ))}
      {sheetOpen && <AppNoticeSheet onClose={() => setAsking(false)} fallbackFocus={done} />}
    </section>
  );
}

/**
 * 출시 알림 신청 시트. 신청이 약속하는 것, 가장 기대하는 것 하나(건너뛸 수 있음), 가격 자리의 무료 한 줄, 아래 고정 "신청하기".
 * 신청이 저장되면 우표첩이 신청했다는 한 줄로 바뀌며 시트도 닫힌다. 고른 칸은 분석 이벤트 속성으로만 남는다
 */
function AppNoticeSheet({ onClose, fallbackFocus }: { onClose: () => void; fallbackFocus: RefObject<HTMLElement | null> }) {
  const t = useTranslations();
  const request = useAppStore((s) => s.requestAppNotice);
  const [wish, setWish] = useState<AppNoticeWish>("none");
  const [busy, setBusy] = useState(false);
  const askAppNotice = () => {
    if (busy) return;
    setBusy(true);
    request(wish)
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      .finally(() => setBusy(false));
  };
  return (
    <Sheet
      title={t("me.appNotice")}
      closeLabel={t("app.close")}
      fallbackFocus={fallbackFocus}
      onClose={onClose}
      footer={
        <>
          <p className={styles.noticeFree}>{t("me.stampBookFree")}</p>
          <button type="button" className={styles.noticeSubmit} aria-disabled={busy || undefined} onClick={askAppNotice}>
            {t("me.appNoticeSubmit")}
          </button>
        </>
      }
    >
      <p className={styles.noticePromise}>{t("me.appNoticePromise")}</p>
      <fieldset className={styles.wish}>
        <legend>{t("me.appNoticeWish")}</legend>
        {LOCKED_ITEMS.map((item) => (
          <label key={item} className={styles.wishOption}>
            <input type="radio" name="app-notice-wish" value={STAMP_WISH[item]} checked={wish === STAMP_WISH[item]} onChange={() => setWish(STAMP_WISH[item])} />
            {t(LABEL[item])}
          </label>
        ))}
      </fieldset>
    </Sheet>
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
