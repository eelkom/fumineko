import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import styles from "./TopBar.module.css";

/**
 * 오늘 화면 맨 위의 줄: 워드마크와 그 아래 한 줄(오늘 날짜). 스크롤해도 위에 붙는다.
 * 워드마크는 영문 FUMINEKO와 그 옆 작은 손글씨 서비스 이름(후미냥, ふみねこ)이다. 영어는 이름이 워드마크와 같아 손글씨를 화면 읽기에만 둔다.
 * 오른쪽 위에는 action(웹의 언어 버튼)을 둘 수 있다. 다른 탭의 머리는 탭 이름 하나인 TabHead다.
 */
export function TopBar({ title, action }: { title: string; action?: ReactNode }) {
  const t = useTranslations("meta");
  const name = t("name");
  const wordmark = t("wordmark");
  const sameAsWordmark = name.toLowerCase() === wordmark.toLowerCase();
  return (
    <header className={styles.top}>
      <p className={styles.brand}>
        <span aria-hidden="true">{wordmark}</span>
        <span className={sameAsWordmark ? styles.srOnly : styles.hand}>{name}</span>
      </p>
      <h1 className={styles.title}>{title}</h1>
      {action && <div className={styles.action}>{action}</div>}
    </header>
  );
}
