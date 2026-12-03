"use client";

import { useEffect, useId, useRef, type MouseEvent, type PointerEvent, type ReactNode, type SyntheticEvent, type Ref, type RefObject } from "react";
import { afterMotion } from "./afterMotion";
import styles from "./Sheet.module.css";

/** 이만큼(px) 넘게 끌어내려 놓으면 닫힌다 */
export const DRAG_CLOSE = 80;

/**
 * 화면 아래에 붙는 종이 시트의 최소 틀: 손잡이, 제목과 X, 내용. 아래 고정 버튼은 footer로 받는다.
 * 열 때 모달로 띄우고(jsdom에는 showModal이 없을 수 있다), 닫기, Esc, 바깥 막을 누르면 닫히며, 닫혀 사라지면 연 버튼으로 초점이 돌아간다.
 * 할 일을 마쳐 연 버튼까지 사라지면 fallbackFocus로 초점을 옮긴다.
 * 손잡이와 제목 줄을 끌어내리면 시트가 따라 내려오고, DRAG_CLOSE를 넘겨 놓으면 닫힌다. 덜 끌면 제자리로 돌아간다.
 * 닫을 때는 모달인 채로 내려가는 모션을 마친 뒤 닫는다(그동안 아래 화면은 누를 수 없다). onClose는 닫힌 뒤에 불린다.
 */
export function Sheet({
  title,
  subtitle,
  closeLabel,
  onClose,
  children,
  footer,
  fallbackFocus,
  titleHidden = false,
  titleRef,
  aside,
  className,
  top,
}: {
  title: string;
  /** 제목 아래 작은 한 줄(날짜 같은 것) */
  subtitle?: string | undefined;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  fallbackFocus?: RefObject<HTMLElement | null>;
  /** 제목을 화면에서 숨기고 창 이름으로만 둔다(편지처럼 제목 없이 보이는 시트) */
  titleHidden?: boolean;
  /** 내용이 바뀔 때 제목으로 초점을 옮기려면 받는다 */
  titleRef?: Ref<HTMLHeadingElement>;
  /** 제목 줄에서 X 왼쪽에 두는 것(편지의 우표와 소인) */
  aside?: ReactNode;
  /** 바탕색 같은 시트의 모양을 바꾸는 클래스 */
  className?: string | undefined;
  /** 시트 위 끝(화면 위에서 px). 주면 그 높이부터 화면 아래까지 덮는다 */
  top?: number | undefined;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  // 끌기 시작한 손가락 높이와 그 손가락. 끌지 않을 때는 null이고, 다른 손가락은 무시한다
  const dragFrom = useRef<number | null>(null);
  const dragPointer = useRef<number | null>(null);

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
    // 대신 받을 곳은 닫히는 때의 것을 읽는다(그사이 새로 그려진 요소일 수 있다)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return () => (before?.isConnected ? before : fallbackFocus?.current)?.focus();
  }, [fallbackFocus]);

  // 닫기 시작: 내려가는 모션(data-closing)을 마친 뒤 닫는다. 이미 닫는 중이면 다시 시작하지 않는다
  const startClose = () => {
    const el = dialog.current;
    if (!el?.open || el.hasAttribute("data-closing")) return;
    el.setAttribute("data-closing", "");
    afterMotion(el, () => el.close());
  };
  // Esc도 같은 모션으로 닫는다
  const closeOnCancel = (e: SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    startClose();
  };
  // 대화상자 자신이 받은 누름은 막을 누른 것이다(내용은 안쪽 .body가 다 덮는다)
  const closeOnBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialog.current) startClose();
  };

  const dragged = (e: PointerEvent) => Math.max(0, e.clientY - (dragFrom.current ?? e.clientY));
  const startDrag = (e: PointerEvent<HTMLDivElement>) => {
    // X 단추는 끌기가 아니라 누르기다
    if (e.button !== 0 || dragFrom.current !== null || (e.target as Element).closest("button")) return;
    dragFrom.current = e.clientY;
    dragPointer.current = e.pointerId;
    dialog.current?.setAttribute("data-dragging", "");
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const moveDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (dragFrom.current === null || e.pointerId !== dragPointer.current || !dialog.current) return;
    dialog.current.style.translate = `0 ${dragged(e)}px`;
  };
  // 끌기를 멈추고 시트를 제자리로 돌린다
  const cancelDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== dragPointer.current) return;
    dragFrom.current = null;
    dragPointer.current = null;
    dialog.current?.removeAttribute("data-dragging");
    dialog.current?.style.removeProperty("translate");
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (dragFrom.current === null || e.pointerId !== dragPointer.current) return;
    const far = dragged(e) > DRAG_CLOSE;
    cancelDrag(e);
    if (far) startClose();
  };

  return (
    <dialog
      ref={dialog}
      className={className ? `${styles.sheet} ${className}` : styles.sheet}
      style={top === undefined ? undefined : { top, height: "auto", maxHeight: "none" }}
      aria-labelledby={titleId} onClose={onClose} onCancel={closeOnCancel} onClick={closeOnBackdrop}>
      <div className={styles.body}>
        <div className={styles.drag} data-part="drag" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={cancelDrag}>
          <span className={styles.grip} data-part="grip" aria-hidden="true" />
          <div className={styles.head}>
            <div className={styles.heading}>
              <h2 ref={titleRef} id={titleId} tabIndex={titleRef ? -1 : undefined} className={titleHidden ? styles.srOnly : styles.title}>
                {title}
              </h2>
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            {aside}
            <button type="button" className={styles.close} aria-label={closeLabel} onClick={startClose}>
              <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </button>
          </div>
        </div>
        {children}
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </dialog>
  );
}
