"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { isAnalyticsChosen, setAnalyticsOn, subscribeAnalyticsChoice } from "@/platform/analytics";
import styles from "./Settings.module.css";
import { SwitchRow } from "./SwitchRow";

/** 서버에서 그릴 때는 기본값(켜짐)을 보이고, 브라우저에서 기기의 선택으로 맞춘다 */
const chosenOnServer = () => true;

/** 설정의 개인정보 묶음: 이용 분석 켜기와 끄기. 선택은 이 기기에 남는다 */
export function AnalyticsSection() {
  const t = useTranslations("settings");
  const on = useSyncExternalStore(subscribeAnalyticsChoice, isAnalyticsChosen, chosenOnServer);
  return (
    <section className={styles.group} aria-labelledby="settings-privacy">
      <h2 id="settings-privacy" className={styles.groupName}>
        {t("privacy")}
      </h2>
      <SwitchRow label={t("analytics")} hint={t("analyticsHint")} on={on} onChange={setAnalyticsOn} />
    </section>
  );
}
