import { useTranslations } from "next-intl";
import styles from "./TopBar.module.css";

/**
 * 웹 앱 화면 맨 위의 줄: 워드마크와 그 아래 한 줄(오늘 날짜나 화면 제목). 스크롤해도 위에 붙는다.
 * 본문에 따로 큰 제목(h1)이 있는 화면은 heading을 끄고 날짜만 보인다.
 */
export function TopBar({ title, heading = true }: { title: string; heading?: boolean }) {
  const t = useTranslations("meta");
  return (
    <header className={styles.top}>
      <p className={styles.brand}>
        <span aria-hidden="true">{t("wordmark")}</span>
        <span className={styles.srOnly}>{t("name")}</span>
      </p>
      {heading ? <h1 className={styles.title}>{title}</h1> : <p className={styles.title}>{title}</p>}
    </header>
  );
}
