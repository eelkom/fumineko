"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { setNewsAlert, useNewsAlertAnswer } from "@/entities/newsAlert/newsAlert";
import { reportError } from "@/platform/reportError";
import { useAppStore } from "@/store/AppStoreProvider";
import { SwitchRow } from "./SwitchRow";

/**
 * 앱 설정의 소식 알림 스위치. 저녁 8시에 소식이 왔다고 알린다. 켜면 기기의 알림 허용을 묻고,
 * 허용받지 못하면 꺼진 채로 기기 설정에서 허용하라는 설명으로 바뀐다. 답하지 않은 사람은 꺼진 것으로 보인다
 */
export function NewsAlertSwitch() {
  const t = useTranslations("me");
  const today = useAppStore((s) => s.today);
  const answer = useNewsAlertAnswer();
  const [pending, setPending] = useState<boolean | null>(null);
  const [denied, setDenied] = useState(false);
  const toggle = (on: boolean) => {
    setPending(on);
    setNewsAlert(on, today)
      .then((granted) => setDenied(on && !granted))
      .catch((error: unknown) => reportError(error instanceof Error ? error : new Error(String(error))))
      .finally(() => setPending(null));
  };
  const on = pending ?? answer?.value === "on";
  return <SwitchRow label={t("newsAlert")} hint={denied ? t("newsAlertDenied") : t("newsAlertHint")} on={on} onChange={toggle} />;
}
