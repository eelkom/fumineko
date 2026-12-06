"use client";

// 동기화 스키마(zod)까지 싣지 않도록 우표첩 진열표만 가져온다
import { isFreeStampItem, STAMP_BOOK_SHELF, type StampBookItem } from "@fumineko/contracts/stampBook";
import { canShowAppNews, seasonOf, type Mood } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { Stamp } from "@/entities/stamp/Stamp";
import { showsProPreview } from "@/platform/billing";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./Me.module.css";

type LockedItem = Exclude<StampBookItem, "season">;

const LABEL: Record<LockedItem, string> = {
  moodSet: "me.stampMoodSet",
  pastSeasons: "me.stampPastSeasons",
  postmarks: "me.stampPostmarks",
  seasonOutfits: "me.stampSeasonOutfits",
};

/** 이번 계절 칸에 보이는 우표. 확정 디자인의 우표첩 첫 칸은 좋아 우표다 */
const SEASON_STAMP_MOOD: Mood = 4;

const FREE_SHELF = STAMP_BOOK_SHELF.filter(isFreeStampItem);

/** 진열하는 칸. Pro를 미리 보여 주지 않는 빌드(첫 앱)는 열린 칸만 둔다 */
const SHELF = showsProPreview ? STAMP_BOOK_SHELF : FREE_SHELF;

/**
 * 후미 우표첩 진열. 이번 계절 우표는 모두에게 열려 있다.
 * 웹은 나머지를 잠긴 채 늘 보이고 머리 오른쪽에 열린 칸 수를 둔다. 결제도 가격도 신청도 없고, 맨 아래 앱 소식은 인스타그램으로 공지한다는 한 줄뿐이다. 힘든 날에는 그 한 줄을 접는다.
 * 첫 앱 빌드는 결제가 없어 잠긴 칸, 칸 수, 가격 자리 한 줄, 앱 소식을 두지 않는다(ADR 0018)
 */
export function StampBookSection() {
  const t = useTranslations();
  const today = useAppStore((s) => s.today);
  const showNews = useAppStore((s) => showsProPreview && canShowAppNews(s.entries, s.today));
  const season = t(`me.seasons.${seasonOf(today)}`);
  return (
    <section className={styles.section} aria-labelledby="me-stamp-book">
      <div className={styles.headingRow}>
        <h2 id="me-stamp-book" className={styles.heading}>
          {t("me.stampBook")}
        </h2>
        {showsProPreview ? (
          <span className={styles.headingCount}>{t("me.stampBookCount", { open: FREE_SHELF.length, total: STAMP_BOOK_SHELF.length })}</span>
        ) : null}
      </div>
      <ul className={styles.shelf}>
        {SHELF.map((item) => {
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
      {showsProPreview ? (
        <>
          <p className={styles.muted}>{t("me.stampBookHint", { season })}</p>
          {/* 가격 자리의 무료 한 줄. 웹에는 가격이 없다 */}
          <p className={styles.muted}>{t("me.stampBookFree")}</p>
        </>
      ) : (
        <p className={styles.muted}>{t("me.stampBookGift", { season })}</p>
      )}
      {showNews ? <p className={styles.muted}>{t("me.appNews")}</p> : null}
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
