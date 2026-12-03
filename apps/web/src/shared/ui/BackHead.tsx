import Link from "next/link";
import styles from "./BackHead.module.css";
import { SCREEN_LINK } from "@/shared/lib/screenMotion";

/**
 * 화면 이동으로 연 화면(설정, 목록)의 머리: 왼쪽 뒤로 버튼(누르는 영역 44)과 화면 이름, 오른쪽에 덧붙임 한 줄(목록 개수).
 * 뒤로는 브라우저 기록이 아니라 돌아갈 화면 주소로 가서, 주소로 바로 들어와도 같은 곳으로 간다.
 */
export function BackHead({ title, backHref, backLabel, aside }: { title: string; backHref: string; backLabel: string; aside?: string | undefined }) {
  return (
    <header className={styles.head}>
      <Link href={backHref} className={styles.back} aria-label={backLabel} transitionTypes={SCREEN_LINK.back} data-press>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M12.5 4 L6.5 10 L12.5 16" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </Link>
      <h1 className={styles.title}>{title}</h1>
      {aside && <span className={styles.aside}>{aside}</span>}
    </header>
  );
}
