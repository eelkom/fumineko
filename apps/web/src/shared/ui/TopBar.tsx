import { useTranslations } from "next-intl";
import styles from "./TopBar.module.css";

/**
 * 오늘 화면 맨 위의 줄: 워드마크와 그 아래 한 줄(오늘 날짜). 스크롤해도 위에 붙는다.
 * 다른 탭의 머리는 탭 이름 하나인 TabHead다.
 */
export function TopBar({ title }: { title: string }) {
  const t = useTranslations("meta");
  return (
    <header className={styles.top}>
      <p className={styles.brand}>
        <span aria-hidden="true">{t("wordmark")}</span>
        <span className={styles.srOnly}>{t("name")}</span>
      </p>
      <h1 className={styles.title}>{title}</h1>
    </header>
  );
}
