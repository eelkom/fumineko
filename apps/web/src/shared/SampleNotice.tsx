"use client";

import { useTranslations } from "next-intl";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./SampleNotice.module.css";

/**
 * 일주일 예시가 보이는 동안 오늘 화면과 돌아보기에 놓이는 한 줄. 처음 연 사람에게는 예시라는 것만 알리고,
 * 다시 보기 중에는 접기 버튼이 붙는다. 예시가 없으면 아무것도 그리지 않는다.
 */
export function SampleNotice() {
  const t = useTranslations("sample");
  const mode = useAppStore((s) => s.sample?.mode);
  const fold = useAppStore((s) => s.foldSample);
  if (!mode) return null;
  return (
    <p className={styles.notice}>
      {t(mode === "first" ? "notice" : "replayNotice")}
      {mode === "replay" && (
        <button type="button" className={styles.fold} onClick={fold}>
          {t("fold")}
        </button>
      )}
    </p>
  );
}
