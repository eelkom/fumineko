"use client";

import { useId } from "react";
import styles from "./Settings.module.css";

/** 설정의 켜기와 끄기 줄. 이름과 설명 오른쪽에 네모 스위치가 있다 */
export function SwitchRow({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (on: boolean) => void }) {
  const labelId = useId();
  const hintId = useId();
  return (
    <button type="button" role="switch" aria-checked={on} aria-labelledby={labelId} aria-describedby={hintId} className={styles.switchRow} onClick={() => onChange(!on)}>
      <span className={styles.switchText}>
        <span id={labelId}>{label}</span>
        <span id={hintId} className={styles.switchHint}>
          {hint}
        </span>
      </span>
      <span className={styles.switch} aria-hidden="true" />
    </button>
  );
}
