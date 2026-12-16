"use client";

import { useTranslations } from "next-intl";
import { appUpdateDeps, type AppUpdateDeps } from "@/platform/appUpdate/deps";
import { onAndroidApp } from "@/platform/shell";
import { Dialog, dialogStyles } from "@/shared/ui/Dialog";
import styles from "./AppUpdateGate.module.css";
import { useAppUpdate } from "./useAppUpdate";

/** 업데이트 안내 대화상자. 닫을 수 없고, 스토어 주소가 있으면 그리로 가는 버튼 하나를 둔다. 스토어 이름은 기기를 따른다. 기록은 건드리지 않는다 */
function AppUpdateDialog({ storeUrl }: { storeUrl: string | null }) {
  const t = useTranslations("appUpdate");
  const store = onAndroidApp() ? "play" : "appStore";
  return (
    <Dialog title={t("title")} lead={storeUrl ? t("body") : t("bodyNoStore", { store })}>
      {storeUrl && (
        <a className={`${dialogStyles.primary} ${styles.storeLink}`} href={storeUrl}>
          {t("button", { store })}
        </a>
      )}
    </Dialog>
  );
}

/**
 * 앱 빌드에서 앱 버전이 최소 지원 버전보다 낮으면 업데이트 안내로 앱을 덮는다. 아래 화면과 기록은 그대로 둔다.
 * 웹 빌드는 이 자리에 빈 모듈(`AppUpdateGate.web.ts`)을 가져온다
 */
export function AppUpdateGate({ deps = appUpdateDeps }: { deps?: AppUpdateDeps }) {
  const update = useAppUpdate(deps);
  return update && <AppUpdateDialog storeUrl={update.storeUrl} />;
}
