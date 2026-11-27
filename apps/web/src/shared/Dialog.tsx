"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./Dialog.module.css";

export { styles as dialogStyles };

/**
 * 고르기를 받는 확인 창. 열리면 모달이 되고, 닫히면(사라지면) 열기 전 초점으로 돌아간다.
 * onClose가 있으면 Esc로 닫히며 그것을 부르고, 없으면 Esc를 막아 버튼으로만 고른다.
 * 버튼은 children으로 받고 dialogStyles.primary·secondary를 쓴다. 오류 문구는 error로 받는다.
 */
export function Dialog({ title, lead, error, onClose, children }: { title: string; lead?: ReactNode; error?: string | null; onClose?: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const leadId = useId();
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = ref.current;
    if (el && !el.open) el.showModal?.();
    return () => before?.focus();
  }, []);
  return (
    <dialog ref={ref} className={styles.dialog} aria-labelledby={titleId} aria-describedby={lead ? leadId : undefined} onClose={onClose} onCancel={onClose ? undefined : (e) => e.preventDefault()}>
      <div className={styles.body}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {lead && (
          <p id={leadId} className={styles.lead}>
            {lead}
          </p>
        )}
        <div className={styles.actions}>{children}</div>
        <p className={styles.error} role="status">
          {error ?? ""}
        </p>
      </div>
    </dialog>
  );
}
