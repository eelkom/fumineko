"use client";

import { PET_NAME_MAX } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import { useCharacterName } from "@/features/pet/useCharacterName";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import styles from "./NamePrompt.module.css";

/**
 * 편지 시트에서 서명을 누르면 열리는 이름 칸. 정하거나 건너뛰면 서명이 다시 버튼이 되지 않는다.
 * 비운 채 정하면 건너뛰기와 같다. 이름은 개인 정보라 오류 보고에도 싣지 않는다.
 */
export function NamePrompt() {
  const t = useTranslations("onboard");
  const name = useCharacterName();
  const namePet = useAppStore((s) => s.namePet);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const hintId = useId();
  const finish = (value: string | null) => {
    if (busy) return;
    setBusy(true);
    // 저장 실패 오류에는 이름이 들어가지 않는다(저장소 오류만 넘긴다)
    namePet(value)
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error("name save failed")))
      .finally(() => setBusy(false));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    finish(draft);
  };
  return (
    <form className={styles.name} aria-labelledby={titleId} onSubmit={submit}>
      <p id={titleId} className={styles.nameTitle}>
        {t("nameTitle")}
      </p>
      <div className={styles.nameRow}>
        <input
          className={styles.nameInput}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label={t("nameLabel")}
          aria-describedby={hintId}
          autoComplete="off"
          maxLength={PET_NAME_MAX * 2}
          enterKeyHint="done"
        />
        <button type="submit" className={styles.nameSave} aria-disabled={busy || undefined}>
          {t("nameSave")}
        </button>
      </div>
      <p id={hintId} className={styles.nameHint}>
        {t("nameHint", { name, max: PET_NAME_MAX })}
      </p>
      <button type="button" className={styles.nameSkip} onClick={() => finish(null)} aria-disabled={busy || undefined}>
        {t("nameSkip")}
      </button>
    </form>
  );
}
