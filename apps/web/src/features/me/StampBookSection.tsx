"use client";

// 동기화 스키마(zod)까지 싣지 않도록 우표첩 상품표만 가져온다
import { isFreeStampItem, priceCurrencyFor, STAMP_BOOK_PRICES, STAMP_BOOK_SHELF, type StampBookItem } from "@fumineko/contracts/stampBook";
import { appNoticeRequested, seasonOf } from "@fumineko/domain";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

const LABEL: Record<Exclude<StampBookItem, "season">, string> = {
  moodSet: "me.stampMoodSet",
  pastSeasons: "me.stampPastSeasons",
  postmarks: "me.stampPostmarks",
  seasonOutfits: "me.stampSeasonOutfits",
};

/**
 * 잠긴 후미 우표첩 진열. 이번 계절 우표는 모두에게 열려 있고 나머지는 잠긴 채 가격과 함께 늘 보인다.
 * 웹은 결제를 받지 않고 "앱 나오면 알려 주세요" 신청만 받는다. 먼저 띄우는 결제 안내는 없다
 */
export function StampBookSection() {
  const t = useTranslations();
  const format = useFormatter();
  const locale = useLocale();
  const today = useAppStore((s) => s.today);
  const requested = useAppStore((s) => appNoticeRequested(s.profiles));
  const request = useAppStore((s) => s.requestAppNotice);
  const [busy, setBusy] = useState(false);
  const season = t(`me.seasons.${seasonOf(today)}`);
  const currency = priceCurrencyFor(locale);
  const prices = STAMP_BOOK_PRICES[currency];
  const money = (value: number) => format.number(value, { style: "currency", currency, maximumFractionDigits: 0 });
  const askAppNotice = () => {
    if (busy) return;
    setBusy(true);
    request()
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      .finally(() => setBusy(false));
  };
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
              <span className={styles.shelfStamp}>{locked && <Lock />}</span>
              <span>{item === "season" ? t("me.stampSeason", { season }) : t(LABEL[item])}</span>
              <span className={styles.muted}>{locked ? t("me.stampLocked") : t("me.stampFree")}</span>
            </li>
          );
        })}
      </ul>
      <p className={styles.muted}>{t("me.stampBookHint", { season })}</p>
      <p className={styles.price}>
        <b>{t("me.stampBookPrice", { lifetime: money(prices.lifetime) })}</b>{" "}
        <span className={styles.muted}>{t("me.stampBookPriceOther", { yearly: money(prices.yearly), monthly: money(prices.monthly) })}</span>
      </p>
      {requested ? (
        <p className={styles.muted} role="status">
          {t("me.appNoticeDone")}
        </p>
      ) : (
        <button type="button" className={styles.noticeButton} aria-disabled={busy || undefined} onClick={askAppNotice}>
          {t("me.appNotice")}
        </button>
      )}
    </section>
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
