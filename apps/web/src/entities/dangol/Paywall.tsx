"use client";

import { DANGOL_TRIAL_DAYS, LAUNCH_DATE } from "@fumineko/contracts/billing";
import { FIRST_FRIEND, foundingUntil, isFoundingOpen, toLocalDate, type LocalDate } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type SyntheticEvent } from "react";
import { billing } from "@/platform/billing/service";
import type { DangolOffer } from "@/platform/billing/types";
import { afterMotion } from "@/shared/ui/afterMotion";
import { BenefitArtText, hasArtText, HERO_ART, SMALL_ART, WIDE_ART } from "./BenefitArtText";
import type { Purchased } from "./paywallModel";
import { PlanPanel, type StatusLine } from "./PlanPanel";
import styles from "./Paywall.module.css";


const BENEFITS_WIDE = ["friends", "sky", "decorate"] as const;
const BENEFITS_SMALL = ["themes", "seasonal", "emoticons", "widgets", "icons", "card"] as const;
type BenefitId = (typeof BENEFITS_WIDE)[number] | (typeof BENEFITS_SMALL)[number];

/** 결제 화면 머리말. 보통은 단골 소개이고, 첫 친구가 온 다음 날 앱이 먼저 열 때는 그날만 쓰는 문구다 */
export type PaywallIntro = "default" | "friendDay";

/**
 * 앱의 단골 결제 화면(Figma 252:6680). 머리(닫기, 구매 복원) 아래 스크롤되는 소개(제목, 대표 무대, 혜택 카드)와 화면에 붙은 결제 칸이다.
 * 결제와 복원은 한 번에 하나만 하고, 결과는 결제 칸의 상태 줄로 알린다.
 * 시트처럼 아래에서 올라오고, 닫기, Esc, 결제 완료 때는 모달인 채로 내려간 뒤 onClose나 onPurchased를 부른다.
 * intro가 friendDay면 머리말만 첫 친구 다음 날 문구(Figma 252:7943)로 바뀌고, 체험을 이미 쓴 계정이면 체험 대신 함께 지내자고 묻는다.
 */
export function Paywall({ today = toLocalDate(new Date()), intro = "default", onClose, onPurchased }: { today?: LocalDate; intro?: PaywallIntro; onClose: () => void; onPurchased: (done: Purchased) => void }) {
  const t = useTranslations("dangol.paywall");
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [offers, setOffers] = useState<DangolOffer[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<StatusLine>(null);
  // 다시 해 보기가 사는 상품. 고른 칸이 아니라 마지막으로 결제하려던 상품이다(평생 링크일 수 있다)
  const [tried, setTried] = useState<DangolOffer["plan"] | null>(null);

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = ref.current;
    if (el && !el.open) el.showModal?.();
    return () => before?.focus();
  }, []);

  useEffect(() => {
    let alive = true;
    void billing.offers().then((list) => alive && setOffers(list));
    return () => {
      alive = false;
    };
  }, []);

  // 내려가는 모션(data-closing)을 마친 뒤 done을 부른다. 이미 내려가는 중이면 다시 시작하지 않는다
  const slideDown = (done: () => void) => {
    const el = ref.current;
    if (el?.hasAttribute("data-closing")) return;
    el?.setAttribute("data-closing", "");
    afterMotion(el, done);
  };
  const close = () => slideDown(onClose);
  const closeOnCancel = (e: SyntheticEvent) => {
    e.preventDefault();
    if (!busy) close();
  };

  async function buy(plan: DangolOffer["plan"]) {
    const offer = offers?.find((o) => o.plan === plan);
    if (!offer || busy) return;
    setBusy(true);
    setLine(null);
    setTried(plan);
    const { outcome, status } = await billing.purchase(plan);
    // 결제가 끝나면 내려가는 동안에도 잠가 두어 다시 사지 못하게 한다
    if (outcome === "purchased") return slideDown(() => onPurchased({ status, offer }));
    setBusy(false);
    setLine(outcome === "cancelled" ? null : outcome);
  }

  async function restore() {
    if (busy) return;
    setBusy(true);
    setLine(null);
    const { outcome } = await billing.restore();
    setBusy(false);
    setLine(outcome === "failed" ? "restoreFailed" : outcome);
  }

  const foundingOpen = LAUNCH_DATE !== null && isFoundingOpen(today, LAUNCH_DATE);
  const foundingLastDay = foundingOpen && LAUNCH_DATE ? lastDayText(foundingUntil(LAUNCH_DATE), locale) : null;

  return (
    <dialog ref={ref} className={styles.screen} aria-labelledby={titleId} onCancel={closeOnCancel}>
      <header className={styles.head}>
        <button type="button" className={styles.close} onClick={close} disabled={busy} aria-label={t("close")} data-press>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
            <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        <button type="button" className={styles.restore} onClick={() => void restore()} disabled={busy} data-press>
          {t("restore")}
        </button>
      </header>

      <div className={styles.scroll}>
        {intro === "friendDay" ? (
          <FriendDayIntro titleId={titleId} trial={offers === null || offers.some((o) => o.plan === "yearly" && o.trial)} />
        ) : (
          <>
            <p className={styles.eyebrow}>{t("eyebrow")}</p>
            <h2 id={titleId} className={styles.title}>
              <span>{t("titleTop")}</span> <span>{t("titleBottom")}</span>
            </h2>
            <p className={styles.lead}>{t("lead")}</p>
          </>
        )}
        <div className={styles.hero} data-art="hero">
          {/* eslint-disable-next-line @next/next/no-img-element -- 앱 묶음은 정적 내보내기라 이미지 최적화 서버가 없고, 그림은 2배 크기 webp로 미리 줄여 두었다 */}
          <img src="/dangol/hero.webp" alt={t("heroAlt")} {...HERO_ART} />
          <BenefitArtText id="hero" art={HERO_ART} />
        </div>

        <h3 className={styles.benefitsTitle}>{t("benefitsTitle")}</h3>
        <ul className={styles.benefits}>
          {BENEFITS_WIDE.map((id) => (
            <Benefit key={id} id={id} wide />
          ))}
          {BENEFITS_SMALL.map((id) => (
            <Benefit key={id} id={id} />
          ))}
        </ul>
        <p className={styles.keep}>{t("keep")}</p>
      </div>

      <PlanPanel offers={offers} busy={busy} line={line} foundingUntil={foundingLastDay} onBuy={(plan) => void buy(plan)} onRetry={tried ? () => void buy(tried) : null} onLater={intro === "friendDay" ? close : null} />
    </dialog>
  );
}

/** 첫 친구가 온 다음 날의 머리말. 스토어 답이 오기 전에는 체험이 있다고 보고 적고, 답에 체험 있는 연간이 없으면(조회 실패 포함) 체험을 약속하지 않는다 */
function FriendDayIntro({ titleId, trial }: { titleId: string; trial: boolean }) {
  const t = useTranslations("dangol.paywall");
  const tName = useTranslations("character");
  const copy = trial ? { ask: t("friendDay.titleTrial", { days: DANGOL_TRIAL_DAYS }), lead: t("friendDay.lead") } : { ask: t("friendDay.titleNow"), lead: t("lead") };
  return (
    <>
      <p className={styles.offerEyebrow}>{t("friendDay.eyebrow", { friend: tName(FIRST_FRIEND) })}</p>
      <h2 id={titleId} className={styles.offerTitle}>
        <span>{t("friendDay.titleTop")}</span> <span>{copy.ask}</span>
      </h2>
      <p className={styles.lead}>{copy.lead}</p>
    </>
  );
}

/** 창립가 마지막 날(그 날 기기 날짜)을 그 언어의 월일 글로 적는다 */
function lastDayText(day: LocalDate, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

function Benefit({ id, wide = false }: { id: BenefitId; wide?: boolean }) {
  const t = useTranslations("dangol.paywall.benefits");
  const art = wide ? WIDE_ART : SMALL_ART;
  return (
    <li className={wide ? `${styles.benefit} ${styles.wide}` : styles.benefit}>
      <div className={styles.benefitArt}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 앱 묶음은 정적 내보내기라 이미지 최적화 서버가 없고, 그림은 2배 크기 webp로 미리 줄여 두었다 */}
        <img src={`/dangol/${id}.webp`} alt="" {...art} />
        {hasArtText(id) && <BenefitArtText id={id} art={art} />}
      </div>
      <p className={styles.benefitTitle}>{t(`${id}.title`)}</p>
      <p className={styles.benefitBody}>{t(`${id}.body`)}</p>
    </li>
  );
}
