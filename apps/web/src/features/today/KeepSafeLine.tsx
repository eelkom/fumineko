"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useCharacterName } from "@/entities/pet/useCharacterName";
import { currentKeepSafeWay } from "@/shared/keepSafe/keepSafe";
import styles from "@/shared/keepSafe/KeepSafe.module.css";

import { LazyHomeScreenSheet, loadHomeScreenSheet } from "@/shared/keepSafe/LazyHomeScreenSheet";
import { reportError } from "@/platform/reportError";
import { useAppStore, useSignedIn } from "@/store/AppStoreProvider";

/**
 * 펼친 쪽지 아래에 한 번 오는 홈 화면 안내 한 줄(언제 오는지는 domain keepSafeNotice). 로그인한 사람에게는 바로 열린다는 말로 온다. 배너나 창 없이 글 한 줄과 텍스트 버튼이고,
 * 누르면 홈 화면에 두는 방법 시트가 이 기기에 맞는 탭으로 열린다. 홈 화면에서 연 앱이나 데스크톱에는 오지 않는다.
 * 오늘 화면 안에서만 그려져(저장소를 읽은 뒤 브라우저에서만) 처음 그릴 때 기기를 바로 본다.
 */
export function KeepSafeLine() {
  const t = useTranslations("keepSafe");
  const [way] = useState(currentKeepSafeWay);
  const [open, setOpen] = useState(false);
  const name = useCharacterName();
  const signedIn = useSignedIn();
  const noteShown = useAppStore((s) => s.noteHomeScreenHintShown);
  // 보인 날을 남겨 다시 오지 않게 한다(그날은 내내 보인다)
  useEffect(() => {
    if (way) noteShown().catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))));
  }, [way, noteShown]);
  if (!way) return null;
  return (
    <div className={styles.line}>
      <span>{signedIn ? t("lineSignedIn") : t("line")}</span>
      <button type="button" className={styles.how} aria-haspopup="dialog" onPointerDown={loadHomeScreenSheet} onFocus={loadHomeScreenSheet} onClick={() => setOpen(true)}>
        {t("how")}
      </button>
      {open && <LazyHomeScreenSheet initial={way} name={name} onClose={() => setOpen(false)} />}
    </div>
  );
}
