import { MOODS } from "@fumineko/domain";
import { useTranslations } from "next-intl";
import { linkColor } from "@/shared/colors";
import styles from "./Report.module.css";

/** 기분별 개수. 주간·월간 카드가 함께 쓴다 */
export function MoodLegend({ counts }: { counts: readonly number[] }) {
  const t = useTranslations();
  return (
    <ul className={styles.legend}>
      {MOODS.map((m, i) => (
        <li key={m}>
          <i style={{ background: linkColor(m) }} aria-hidden="true" />
          {t("report.moodCount", { mood: t(`mood.${m}`), count: counts[i] ?? 0 })}
        </li>
      ))}
    </ul>
  );
}
