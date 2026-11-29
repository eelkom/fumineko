import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import styles from "./page.module.css";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <main className={styles.column}>
      <h1 className={styles.brand}>{t("title")}</h1>
      <Link href="/app">{t("home")}</Link>
    </main>
  );
}
