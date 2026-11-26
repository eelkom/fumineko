"use client";

import { MILESTONES, type Milestone } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "@/shared/formatLength";
import { growthNotice, type GrowthEvent } from "./growthEvent";
import styles from "./GrowthFeedback.module.css";

const TOAST_MS = 3000;

/**
 * 마디가 늘었을 때의 알림. 화면 읽기에는 자란 길이와 무늬를 늘 알리고, 눈에는 레어·에픽일 때만
 * 아래 알림을 잠깐 띄운다. 큰 목표(버스, 고래)를 넘으면 축하 창을 연다. 작은 목표는 쪽지 아래 한 줄이 맡는다.
 * 축하 창은 부모가 열어도 된다고 할 때(canCelebrate, 쪽지를 편 뒤) 열고, 스스로 닫히지 않고 사용자가 닫는다. 기록 뒤 한 번에 뜨는 창은 이것 하나다.
 * 알림과 축하는 이 탭에서 기록했을 때만 한다. 다른 탭의 기록은 그 탭에서 이미 축하했다.
 */
export function GrowthFeedback({ growth, canCelebrate = true }: { growth: GrowthEvent | null; canCelebrate?: boolean }) {
  const t = useTranslations();
  const locale = useLocale();
  // 끈 사건 번호만 상태로 둔다. 새 사건이 오면 저절로 다시 보이고, 끄는 것은 타이머와 닫기 버튼이 한다
  const [toastOff, setToastOff] = useState(0);
  const [closed, setClosed] = useState(0);
  const lastAdded = useAppStore((s) => s.lastAddedSegmentId);
  const seq = growth?.seq ?? 0;
  const { mine, big } = growthNotice(growth, lastAdded);
  const toast = mine && mine.segment.rarity !== "common" && toastOff !== seq ? mine : null;
  const celebrate = mine !== null && big !== null && canCelebrate && closed !== seq;

  useEffect(() => {
    if (!seq) return;
    const timer = setTimeout(() => setToastOff(seq), TOAST_MS);
    return () => clearTimeout(timer);
  }, [seq]);

  const rarityText = (ev: GrowthEvent) =>
    ev.segment.rarity === "common"
      ? ""
      : t(ev.segment.rarity === "epic" ? "today.epicFound" : "today.rareFound", { pattern: t(`pattern.${ev.segment.patternId}`) });

  return (
    <>
      <p className={styles.srOnly} role="status">
        {growth && <span key={growth.seq}>{[t("today.grew", { length: formatLength(growth.grewCm, locale) }), rarityText(growth)].filter(Boolean).join(". ")}</span>}
      </p>
      {toast && (
        <p key={toast.seq} className={toast.segment.rarity === "epic" ? styles.toastEpic : styles.toast} aria-hidden="true">
          {rarityText(toast)}
        </p>
      )}
      {celebrate && <Celebration key={mine.seq} event={mine} reached={big} onClose={() => setClosed(mine.seq)} />}
    </>
  );
}

function Celebration({ event, reached, onClose }: { event: GrowthEvent; reached: Milestone; onClose: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const next = MILESTONES[MILESTONES.findIndex((m) => m.id === reached.id) + 1];

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
  }, []);

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onClose={onClose}>
      <p>{t("celebrate.reached", { length: formatLength(event.lengthCm, locale) })}</p>
      <h2 id={titleId}>{t("celebrate.title", { name: t(`milestone.${reached.id}`) })}</h2>
      <p>{next ? t("celebrate.next", { name: t(`milestone.${next.id}`), length: formatLength(next.cm, locale) }) : t("celebrate.last")}</p>
      <button type="button" className={styles.primary} autoFocus onClick={() => dialog.current?.close()}>
        {t("celebrate.continue")}
      </button>
    </dialog>
  );
}
