"use client";

import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useState } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { currentKeepSafeWay } from "@/shared/keepSafe/keepSafe";
import styles from "@/shared/keepSafe/KeepSafe.module.css";

// 시트는 첫 진입 번들에 넣지 않고, 손가락이 닿거나 초점이 오면 미리 불러 누를 때 늦지 않게 한다
const loadSheet = () => import("@/shared/keepSafe/HomeScreenSheet");
const HomeScreenSheet = dynamic(loadSheet, { ssr: false });

/**
 * 처음 기록한 날 펼친 쪽지 아래에 한 번 오는 기록 지키기 안내 한 줄. 배너나 창 없이 글 한 줄과 텍스트 버튼이고,
 * 누르면 홈 화면에 두는 방법 시트가 이 기기에 맞는 탭으로 열린다. 홈 화면에서 연 앱이나 데스크톱에는 오지 않는다.
 * 오늘 화면 안에서만 그려져(저장소를 읽은 뒤 브라우저에서만) 처음 그릴 때 기기를 바로 본다.
 */
export function KeepSafeLine() {
  const t = useTranslations("keepSafe");
  const [way] = useState(currentKeepSafeWay);
  const [open, setOpen] = useState(false);
  const name = useCharacterName();
  if (!way) return null;
  return (
    <div className={styles.line}>
      <span>{t("line")}</span>
      <button type="button" className={styles.how} aria-haspopup="dialog" onPointerDown={loadSheet} onFocus={loadSheet} onClick={() => setOpen(true)}>
        {t("how")}
      </button>
      {open && <HomeScreenSheet initial={way} name={name} onClose={() => setOpen(false)} />}
    </div>
  );
}
