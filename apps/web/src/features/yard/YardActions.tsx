"use client";

import { dayPart, lightsAreOff, toLocalDate, type YardState } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { petHaptic } from "@/platform/haptics";
import { Sheet } from "@/shared/ui/Sheet";
import { useAppStore } from "@/store/AppStoreProvider";
import { lineKey } from "./yardText";
import styles from "./Yard.module.css";

/**
 * 무대 아래 아이콘 셋. 쓰다듬기는 늘 있고(앱에서는 가볍게 진동한다), 가운데는 밤이면 불 끄기, 비운 흔적이 있는 낮이면 낙엽 쓸기,
 * 그 밖의 낮에는 누를 수 없는 불 끄기다. 우체통은 후미 편지를 열고, 안 읽은 편지가 있으면 숫자 없는 빨간 점이 있다
 */
export function YardActions({ state, now, day }: { state: YardState; now: Date; day: number }) {
  const t = useTranslations("yard");
  const actInYard = useAppStore((s) => s.actInYard);
  const [letters, setLetters] = useState(false);
  const night = dayPart(now.getHours()) === "night";
  const asleep = lightsAreOff(state, toLocalDate(now), now.getHours());
  const middle = !night && state.leaves > 0 ? "sweep" : "lightsOff";
  const pet = () => {
    petHaptic();
    void actInYard("pet");
  };
  return (
    <>
        <div className={styles.actions} role="group" aria-label={t("actions.label")}>
          <button type="button" className={styles.action} onClick={pet} data-press>
            <PawIcon />
            {t("actions.pet")}
          </button>
          {middle === "sweep" ? (
            <button type="button" className={styles.action} onClick={() => void actInYard("sweep")} data-press>
              <BroomIcon />
              {t("actions.sweep")}
            </button>
          ) : (
            <button type="button" className={styles.action} onClick={() => void actInYard("lightsOff")} disabled={!night || asleep} aria-pressed={asleep} data-press>
              <LampIcon />
              {t("actions.lightsOff")}
            </button>
          )}
          <button
            type="button"
            className={styles.action}
            onClick={() => setLetters(true)}
            aria-label={state.unreadLetters > 0 ? `${t("actions.mailbox")} ${t("actions.unread")}` : undefined}
            data-press
          >
            <span className={styles.mailIcon}>
              <MailIcon />
              {state.unreadLetters > 0 && <span className={styles.dot} aria-hidden="true" />}
            </span>
            {t("actions.mailbox")}
          </button>
        </div>
      {letters && <LettersSheet count={state.unreadLetters} day={day} onClose={() => setLetters(false)} />}
    </>
  );
}

/** 우체통을 열면 보이는 후미 편지. 연 순간 읽은 것으로 남는다 */
function LettersSheet({ count, day, onClose }: { count: number; day: number; onClose: () => void }) {
  const t = useTranslations("yard.letters");
  const readYardLetters = useAppStore((s) => s.readYardLetters);
  // 연 순간의 편지 수. 읽은 것으로 남겨도 시트를 닫을 때까지 그대로 보인다
  const [shown] = useState(count);
  const marked = useRef(false);
  useEffect(() => {
    if (marked.current || shown === 0) return;
    marked.current = true;
    void readYardLetters();
  }, [shown, readYardLetters]);
  return (
    <Sheet title={t("title")} closeLabel={t("close")} onClose={onClose}>
      {shown === 0 ? (
        <p className={styles.hint}>{t("empty")}</p>
      ) : (
        <ul className={styles.letters}>
          {Array.from({ length: shown }, (_, i) => (
            <li key={i} className={styles.letter}>
              {t(`lines.${lineKey(day + i)}`)}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

const ICON = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;
const PawIcon = () => (
  <svg {...ICON}>
    <path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14c0 3.3-2.2 6-5.5 6S6 18 5 15.5l-1-3a1.4 1.4 0 0 1 2.5-1.2L8 13.5" />
  </svg>
);
const BroomIcon = () => (
  <svg {...ICON}>
    <path d="M14 3l-4 10M7 13h7l1 8H6l1-8ZM9 17v4M12 17v4" />
  </svg>
);
const LampIcon = () => (
  <svg {...ICON}>
    <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" />
  </svg>
);
const MailIcon = () => (
  <svg {...ICON}>
    <path d="M7 21V10a5 5 0 0 1 10 0v11ZM7 21h10M10 13h4" />
  </svg>
);
