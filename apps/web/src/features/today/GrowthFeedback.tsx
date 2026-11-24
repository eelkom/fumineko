"use client";

import { MILESTONES } from "@nobinobi/domain";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useAppStore } from "@/store/AppStoreProvider";
import { formatLength } from "./formatLength";
import type { GrowthEvent } from "./growthEvent";
import styles from "./GrowthFeedback.module.css";

const TOAST_MS = 3000;

/**
 * 마디가 늘었을 때의 알림. 화면 읽기에는 자란 길이와 무늬를 늘 알리고, 눈에는 레어·에픽일 때만
 * 아래 알림을 잠깐 띄운다. 목표를 넘으면 축하 창을 연다. 축하 창은 스스로 닫히지 않고 사용자가 닫는다.
 * 알림과 축하는 이 탭에서 기록했을 때만 한다. 다른 탭의 기록은 그 탭에서 이미 축하했다.
 */
export function GrowthFeedback({ growth }: { growth: GrowthEvent | null }) {
  const t = useTranslations();
  const locale = useLocale();
  // 끈 사건 번호만 상태로 둔다. 새 사건이 오면 저절로 다시 보이고, 끄는 것은 타이머와 닫기 버튼이 한다
  const [toastOff, setToastOff] = useState(0);
  const [closed, setClosed] = useState(0);
  const lastAdded = useAppStore((s) => s.lastAddedSegmentId);
  const seq = growth?.seq ?? 0;
  const mine = growth !== null && growth.segment.id === lastAdded;
  const toast = mine && growth.segment.rarity !== "common" && toastOff !== seq ? growth : null;
  const milestone = mine && growth.crossed.length && closed !== seq ? growth : null;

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
      {milestone && <Celebration key={milestone.seq} event={milestone} onClose={() => setClosed(milestone.seq)} />}
    </>
  );
}

function Celebration({ event, onClose }: { event: GrowthEvent; onClose: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const reached = event.crossed.at(-1)!;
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
