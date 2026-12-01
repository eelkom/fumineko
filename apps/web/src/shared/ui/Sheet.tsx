"use client";

import { useEffect, useId, useRef, type MouseEvent, type ReactNode, type RefObject } from "react";
import styles from "./Sheet.module.css";

/**
 * 화면 아래에 붙는 종이 시트의 최소 틀: 손잡이, 제목과 X, 내용. 아래 고정 버튼은 footer로 받는다.
 * 열 때 모달로 띄우고(jsdom에는 showModal이 없을 수 있다), 닫기, Esc, 바깥 막을 누르면 닫히며, 닫혀 사라지면 연 버튼으로 초점이 돌아간다.
 * 할 일을 마쳐 연 버튼까지 사라지면 fallbackFocus로 초점을 옮긴다.
 */
export function Sheet({
  title,
  closeLabel,
  onClose,
  children,
  footer,
  fallbackFocus,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
    // 대신 받을 곳은 닫히는 때의 것을 읽는다(그사이 새로 그려진 요소일 수 있다)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => (before?.isConnected ? before : fallbackFocus?.current)?.focus();
  }, [fallbackFocus]);

  // 대화상자 자신이 받은 누름은 막을 누른 것이다(내용은 안쪽 .body가 다 덮는다)
  const closeOnBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialog.current) dialog.current.close();
  };

  return (
    <dialog ref={dialog} className={styles.sheet} aria-labelledby={titleId} onClose={onClose} onClick={closeOnBackdrop}>
      <div className={styles.body}>
        <span className={styles.grip} aria-hidden="true" />
        <div className={styles.head}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          <button type="button" className={styles.close} aria-label={closeLabel} onClick={() => dialog.current?.close()}>
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        </div>
        {children}
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </dialog>
  );
}
