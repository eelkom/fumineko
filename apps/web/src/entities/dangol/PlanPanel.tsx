"use client";

import { DANGOL_TRIAL_DAYS } from "@fumineko/contracts/billing";
import { LEGAL_PATHS } from "@fumineko/legal/versions";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import type { DangolOffer } from "@/platform/billing/types";
import { ctaOf, firstPick, notesOf, perMonthOf, taxOf, type PickedPlan } from "./paywallModel";
import styles from "./PlanPanel.module.css";

/** 결제 칸 버튼 바로 위 한 줄. 결제를 닫으면 아무 줄도 띄우지 않는다 */
export type StatusLine = "failed" | "pending" | "restored" | "none" | "restoreFailed" | null;

/**
 * 결제 화면 밑에 붙는 결제 칸(Figma 252:6680 아래, 256:21668, 256:22834, 256:24248, 258:25057).
 * 연간과 월간은 같은 크기이고 연간이 골라진 채 열리며, 고른 칸에 따라 버튼 말과 필수 안내가 바뀐다. 평생은 링크로 바로 결제한다.
 * 가격은 스토어가 준 현지 가격 글을 쓰고, 체험 자격이 확인되지 않으면 체험 문장을 숨긴다. 창립가 기간이면 foundingUntil(마지막 날 글)을 받는다.
 */
export function PlanPanel({
  offers,
  busy,
  line,
  foundingUntil,
  onBuy,
  onRetry,
  onLater = null,
}: {
  /** 스토어 상품. 받기 전이면 null */
  offers: readonly DangolOffer[] | null;
  busy: boolean;
  line: StatusLine;
  foundingUntil: string | null;
  onBuy: (plan: DangolOffer["plan"]) => void;
  /** 실패 줄의 다시 해 보기. 마지막으로 결제하려던 상품을 다시 산다 */
  onRetry: (() => void) | null;
  /** 앱이 먼저 연 결제 화면의 "다음에 볼게요". 있으면 약관 줄 오른쪽에 둔다 */
  onLater?: (() => void) | null;
}) {
  const t = useTranslations("dangol.paywall");
  const tLegal = useTranslations("legal");
  const locale = useLocale();
  const [chosen, setChosen] = useState<PickedPlan>(null);
  const list = offers ?? [];
  const picked = chosen ?? firstPick(list);
  const yearly = list.find((o) => o.plan === "yearly");
  const monthly = list.find((o) => o.plan === "monthly");
  const lifetime = list.find((o) => o.plan === "lifetime");
  const cta = ctaOf(picked, list);
  const yearlyBadge = yearly?.trial ? t("trialBadge", { days: DANGOL_TRIAL_DAYS }) : null;
  const yearlyLead = yearly?.trial ? t("yearlyTrial", { days: DANGOL_TRIAL_DAYS }) : t("yearlyNow");
  const lifetimeText = lifetime && (foundingUntil ? t("lifetimeFounding", { price: lifetime.priceString, until: foundingUntil }) : t("lifetime", { price: lifetime.priceString }));
  return (
    <section className={styles.panel} aria-label={t("plans")}>
      {list.length === 0 ? (
        <p className={styles.waiting} role="status">
          {offers === null ? t("loading") : t("unavailable")}
        </p>
      ) : (
        <>
          <div className={styles.plans} role="radiogroup" aria-label={t("plans")}>
            {yearly && (
              <PlanCard picked={picked === "yearly"} onPick={() => setChosen("yearly")} name={t("yearly")} price={yearly.priceString} badge={yearlyBadge}>
                <span className={styles.planLead}>{yearlyLead}</span>
                <span>{t("yearlyRenew")}</span>
                <span>{t("perMonth", { price: perMonthOf(yearly) })}</span>
              </PlanCard>
            )}
            {monthly && (
              <PlanCard picked={picked === "monthly"} onPick={() => setChosen("monthly")} name={t("monthly")} price={monthly.priceString} badge={null}>
                <span className={styles.planLead}>{t("monthlyNow")}</span>
                <span>{t("monthlyRenew")}</span>
              </PlanCard>
            )}
          </div>
          {lifetime && (
            <button type="button" className={styles.lifetime} onClick={() => onBuy("lifetime")} disabled={busy} data-press>
              {lifetimeText}
            </button>
          )}
          <p className={styles.status} role="status" data-line={line ?? undefined}>
            {line && <span>{t(`status.${line}`)}</span>}
            {line === "failed" && onRetry && (
              <button type="button" className={styles.retry} onClick={onRetry} disabled={busy} data-press>
                {t("status.retry")}
              </button>
            )}
          </p>
          <button type="button" className={styles.cta} disabled={!cta.enabled || busy} aria-busy={busy} onClick={() => picked && onBuy(picked)} data-press>
            {busy ? t("cta.busy") : t(cta.key, cta.values)}
          </button>
          {/* 고르지 않은 요금제의 안내도 보이지 않게 같은 자리에 겹쳐, 줄 수가 달라도 칸 높이가 바뀌지 않는다 */}
          <div className={styles.notesStack}>
            {(["yearly", "monthly"] as const).map((plan) => {
              const notes = notesOf(plan, list);
              const offer = list.find((o) => o.plan === plan);
              return (
                notes &&
                offer && (
                  <p key={plan} className={styles.notes} aria-hidden={plan !== picked}>
                    {t(notes.key, { ...notes.values, tax: t(taxOf(offer.currencyCode)) })}
                  </p>
                )
              );
            })}
          </div>
        </>
      )}
      <p className={styles.links}>
        <a href={`/${locale}${LEGAL_PATHS.terms}`} target="_blank" rel="noopener">
          {t("terms")}
        </a>
        <a href={`/${locale}${LEGAL_PATHS.privacy}`} target="_blank" rel="noopener">
          {t("privacy")}
        </a>
        {/* 일본에서 파는 사람이 밝혀야 하는 판매 조건 */}
        {locale === "ja" && (
          <a href={`/${locale}${LEGAL_PATHS.tokushoho}`} target="_blank" rel="noopener">
            {tLegal("tokushoho")}
          </a>
        )}
        {onLater && (
          <button type="button" className={styles.later} onClick={onLater} disabled={busy} data-press>
            {t("friendDay.later")}
          </button>
        )}
      </p>
    </section>
  );
}

function PlanCard({ picked, onPick, name, price, badge, children }: { picked: boolean; onPick: () => void; name: string; price: string; badge: string | null; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={picked} className={styles.plan} onClick={onPick} data-press>
      <span className={styles.planHead}>
        <span className={styles.dot} aria-hidden="true" />
        <span className={styles.planName}>{name}</span>
        {badge && <span className={styles.badge} data-badge>{badge}</span>}
      </span>
      <span className={styles.price}>{price}</span>
      <span className={styles.planBody}>{children}</span>
    </button>
  );
}
