"use client";

import type { Entry, LocalDate } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { linkColor } from "@/shared/lib/colors";
import { endsWithConsonant } from "@/shared/lib/koParticle";
import { Envelope } from "./Envelope";
import styles from "./YearLetterCard.module.css";

/**
 * 1년 배달 카드. 회상 자리에 와서 열어 보거나 나중에 연다. 열면 그날 날짜, 기분, 한 줄이 보이고 닫으면 그날 화면에서 접힌다.
 * 연 상태는 저장하지 않는다(그날 다시 오늘 화면을 열면 다시 온다). 무엇을 보일지는 오늘 화면이 정해 넘긴다.
 */
export function YearLetterCard({ date, entry, onDismiss }: { date: LocalDate; entry: Entry; onDismiss: () => void }) {
  const t = useTranslations();
  const name = useCharacterName();
  const [opened, setOpened] = useState(false);
  const body = useRef<HTMLParagraphElement>(null);
  const card = useRef<HTMLElement>(null);
  // 카드가 사라지면 누른 단추와 함께 초점도 사라지므로, 화면 순서에서 카드 바로 앞에 있던 누를 곳으로 초점을 옮긴다
  const dismiss = () => {
    const focusables = [...document.querySelectorAll<HTMLElement>("button, input, a[href], [tabindex]:not([tabindex='-1'])")];
    const before = focusables.filter((el) => card.current && card.current.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING).at(-1);
    onDismiss();
    requestAnimationFrame(() => before?.focus());
  };
  const open = () => {
    setOpened(true);
    // 누른 단추가 사라지므로 읽기 도구가 편지 글로 바로 가도록 초점을 옮긴다
    requestAnimationFrame(() => body.current?.focus());
  };
  // 펼치면 장식 라벨 아래에 그날 날짜와 기분 줄이 더해진다
  const dayLine = `${date.replaceAll("-", ".")}  ${t(`mood.${entry.mood}`)}`;
  return (
    <section ref={card} className={styles.card} aria-label={t("yearLetter.label")}>
      <div className={styles.head}>
        <Envelope color={linkColor(entry.mood)} />
        <span className={styles.eyebrow}>{t("yearLetter.eyebrow")}</span>
      </div>
      {opened ? (
        <>
          <span className={styles.eyebrow}>{dayLine}</span>
          <p ref={body} tabIndex={-1} className={styles.title}>
            {entry.note ?? t("today.noNote")}
          </p>
          <p className={styles.fumi}>{t("yearLetter.read")}</p>
          <button type="button" className={styles.text} onClick={dismiss}>
            {t("yearLetter.close")}
          </button>
        </>
      ) : (
        <>
          <p className={styles.title}>{t("yearLetter.title", { name, final: endsWithConsonant(name) ? "consonant" : "other" })}</p>
          <p className={styles.fumi}>{t("yearLetter.fumi")}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={open}>
              {t("yearLetter.open")}
            </button>
            <button type="button" className={styles.text} onClick={dismiss}>
              {t("yearLetter.later")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
