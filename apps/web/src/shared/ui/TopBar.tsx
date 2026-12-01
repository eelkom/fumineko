import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import styles from "./TopBar.module.css";

/**
 * 오늘 화면 맨 위의 줄: 워드마크와 그 아래 한 줄(오늘 날짜). 스크롤해도 위에 붙는다.
 * 오른쪽 위에는 action(웹의 언어 버튼)을 둘 수 있다. 다른 탭의 머리는 탭 이름 하나인 TabHead다.
 */
export function TopBar({ title, action }: { title: string; action?: ReactNode }) {
  const t = useTranslations("meta");
  return (
    <header className={styles.top}>
      <p className={styles.brand}>
        <span aria-hidden="true">{t("wordmark")}</span>
        <span className={styles.srOnly}>{t("name")}</span>
      </p>
      <h1 className={styles.title}>{title}</h1>
      {action && <div className={styles.action}>{action}</div>}
    </header>
  );
}
