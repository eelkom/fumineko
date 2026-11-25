import { useTranslations } from "next-intl";
import styles from "./TopBar.module.css";

/** 웹 앱 화면 맨 위의 줄: 워드마크와 화면 제목(h1). 스크롤해도 위에 붙는다 */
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
