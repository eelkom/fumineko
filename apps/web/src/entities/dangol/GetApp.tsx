"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { AppStoreQr } from "./AppStoreQr";
import styles from "./DangolSheet.module.css";

const COMPUTER = "(hover: hover) and (pointer: fine)";
const subscribeComputer = (onChange: () => void) => {
  const query = matchMedia(COMPUTER);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
/** 마우스로 가리키는 컴퓨터 화면인가. 서버 렌더에서는 아니다 */
const useIsComputer = (): boolean => useSyncExternalStore(subscribeComputer, () => matchMedia(COMPUTER).matches, () => false);

/** 앱 받기. 휴대폰에서는 App Store 버튼이고, 컴퓨터에서는 휴대폰 카메라로 비출 QR 코드와 안내 한 줄이다 */
export function GetApp({ url }: { url: string }) {
  const t = useTranslations("dangol.sheet");
  const isComputer = useIsComputer();
  if (isComputer)
    return (
      <div className={styles.qr}>
        <AppStoreQr url={url} label={t("qrLabel")} />
        <p className={styles.qrText}>{t("qr")}</p>
      </div>
    );
  return (
    <a className={styles.secondary} href={url} target="_blank" rel="noreferrer" data-press>
      {t("appStore")}
    </a>
  );
}
