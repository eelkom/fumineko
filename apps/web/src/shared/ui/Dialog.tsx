"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./Dialog.module.css";

export { styles as dialogStyles };

/**
 * 고르기를 받는 확인 창. 열리면 모달이 되고, 닫히면(사라지면) 열기 전 초점으로 돌아간다.
 * onClose가 있으면 Esc로 닫히며 그것을 부르고, 없으면 Esc를 막아 버튼으로만 고른다.
 * 버튼은 children으로 받아 세로로 쌓고 dialogStyles.primary·secondary를 쓴다. 되돌릴 수 없는 일을 묻는 창은 안전한 쪽(취소)이 주 버튼이다.
 * 제목 위에 그림을 둘 때는 art로 받는다. 오류 문구는 error로 받는다.
 * 열 때 막과 창이 흐려졌다 나타나고, pop이면 창이 커지며 튀어나온다(축하).
 */
export function Dialog({
  title,
  lead,
  art,
  centered = false,
  pop = false,
  error,
  onClose,
  children,
}: {
  title: string;
  lead?: ReactNode;
  art?: ReactNode;
  /** 글을 가운데로 모은다(축하처럼 그림이 있는 창) */
  centered?: boolean;
  /** 열 때 창이 커지며 튀어나온다(축하처럼 기쁜 소식) */
  pop?: boolean;
  error?: string | null;
  onClose?: (() => void) | undefined;
  children: ReactNode;
}) {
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
    <dialog ref={ref} className={pop ? `${styles.dialog} ${styles.pop}` : styles.dialog} aria-labelledby={titleId} aria-describedby={lead ? leadId : undefined} onClose={onClose} onCancel={onClose ? undefined : (e) => e.preventDefault()}>
      <div className={centered ? `${styles.body} ${styles.centered}` : styles.body}>
        {art && <div className={styles.art}>{art}</div>}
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
