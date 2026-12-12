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
/* 아이콘 셋은 Figma 252:4222, 252:4226, 252:4230의 선을 그대로 옮긴다 */
const PawIcon = () => (
  <svg {...ICON}>
    <path
      transform="translate(4 3)"
      d="M3 10V3.5a1.5 1.5 0 0 1 3 0V9M6 8V1.5a1.5 1.5 0 0 1 3 0V8V2.5a1.5 1.5 0 0 1 3 0V9V5.5a1.5 1.5 0 0 1 3 0V12c0 4-3 6.5-6.5 6.5-2.6 0-4.2-1.2-5.6-3.2L.3 11.6a1.5 1.5 0 0 1 2.4-1.8L4 11.5"
    />
  </svg>
);
const BroomIcon = () => (
  <svg {...ICON}>
    <path transform="translate(5 3)" d="M10 0L5.5 9M4 12l-1 6M7 12v6M10 12l1 6M2 9h8l2 9H0l2-9Z" />
  </svg>
);
const LampIcon = () => (
  <svg {...ICON}>
    <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z" />
  </svg>
);
const MailIcon = () => (
  <svg {...ICON}>
    <path
      transform="translate(5 2.6)"
      d="M4 7.4h6M0 18.4h14M1 18.4v-12c0-1.5.4-2.6 1-3.4V1c0-.9.9-1.3 1.5-.7l1.9 2.1h3.2L10.5.3c.6-.6 1.5-.2 1.5.7v2c.6.8 1 1.9 1 3.4v12Z"
    />
  </svg>
);
