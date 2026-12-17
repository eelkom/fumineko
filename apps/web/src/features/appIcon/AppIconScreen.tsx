"use client";

import { APP_ICON_IDS, type AppIconId } from "@fumineko/contracts";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useCurrentAppIcon } from "@/entities/appIcon/useCurrentAppIcon";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { useDangolStatus } from "@/entities/dangol/useDangolStatus";
import { appIconBridge } from "@/platform/appIcon/appIconBridge";
import { reportError } from "@/platform/reportError";
import { onAndroidApp } from "@/platform/shell";
import { appPath } from "@/shared/lib/appPaths";
import { BackHead } from "@/shared/ui/BackHead";
import styles from "./AppIcon.module.css";

/** 칸 그림. Figma 앱 아이콘 첫 출시 5종(252:11144)을 내보낸 것이다 */
const ICON_SRC = (id: AppIconId) => `/app-icons/${id}.webp`;

/**
 * 앱 아이콘 화면(Figma 앱 아이콘 고르기). 다섯 아이콘이 기본부터 있고 지금 아이콘에 "쓰는 중" 딱지가 있다.
 * 고르면 iOS는 바로, Android는 앱을 나갈 때 홈 화면 아이콘이 바뀐다. 단골(체험 포함)이 아니면 단골 아이콘 넷이 잠겨 있고, 잠긴 칸과 "단골 혜택 보기"가 단골 창을 연다.
 * 단골인지 스토어 답이 오기 전에는 고를 수 없고 잠금도 보이지 않는다. 아이콘을 바꿀 수 없는 기기(브라우저)로 들어오면 설정으로 돌려보낸다
 */
export function AppIconScreen() {
  const t = useTranslations("settings.appIcon");
  const tApp = useTranslations("app");
  const locale = useLocale();
  const router = useRouter();
  const { status } = useDangolStatus();
  const known = status !== null;
  const dangol = status?.active === true;
  // 기기에 물은 지금 아이콘. 답이 오기 전에는 어느 칸에도 딱지가 없다
  const [current, setCurrent] = useCurrentAppIcon();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [door, setDoor] = useState(false);

  useEffect(() => {
    if (!appIconBridge.available) router.replace(appPath(locale, "/app/me/settings"));
  }, [router, locale]);

  const isLocked = (id: AppIconId) => known && id !== "basic" && !dangol;

  async function choose(id: AppIconId) {
    if (!known) return;
    if (isLocked(id)) {
      setDoor(true);
      return;
    }
    if (busy || id === current) return;
    setBusy(true);
    setFailed(false);
    try {
      await appIconBridge.set(id);
      setCurrent(id);
    } catch (error) {
      // 사용자가 iOS 알림을 닫거나 기기가 거절하면 지금 아이콘을 그대로 두고 한 줄로 알린다
      reportError(error instanceof Error ? error : new Error(String(error)));
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <BackHead title={t("title")} backHref={appPath(locale, "/app/me/settings")} backLabel={tApp("back")} />
      <div className={styles.page}>
        <p className={styles.lead}>{t("lead")}</p>
        <ul className={styles.grid}>
          {APP_ICON_IDS.map((id) => {
            const name = t(`names.${id}`);
            const locked = isLocked(id);
            const on = id === current;
            return (
              <li key={id} className={styles.cell}>
                <button
                  type="button"
                  className={styles.choice}
                  aria-pressed={on}
                  aria-label={locked ? `${name} ${t("locked")}` : name}
                  onClick={() => void choose(id)}
                  disabled={busy || !known}
                  data-press
                >
                  <span className={styles.thumb}>
                    {/* 그림은 이름이 설명하므로 대체 글을 비운다 */}
                    {/* eslint-disable-next-line @next/next/no-img-element -- 앱 묶음은 정적 내보내기라 이미지 최적화 서버가 없고, 그림은 2배 크기 webp로 미리 줄여 두었다 */}
                    <img className={styles.icon} src={ICON_SRC(id)} alt="" width={72} height={72} data-locked={locked || undefined} />
                  </span>
                  <span className={styles.name} aria-hidden="true">
                    {name}
                  </span>
                </button>
                {/* 딱지 글자가 버튼 이름과 어긋나지 않게 버튼 밖 같은 자리에 둔다 */}
                {on && (
                  <span className={styles.current} aria-hidden="true">
                    {t("current")}
                  </span>
                )}
                {locked && <LockBadge label={t("badge")} />}
              </li>
            );
          })}
        </ul>
        <p className={styles.status} role="status">
          {failed && t("failed")}
        </p>
        {!known ? null : dangol ? (
          <p className={styles.note}>{t(onAndroidApp() ? "noteOnLeave" : "note")}</p>
        ) : (
          <>
            <p className={styles.note}>{t("lockedNote")}</p>
            <button type="button" className={styles.cta} onClick={() => setDoor(true)} data-press>
              {t("cta")}
            </button>
          </>
        )}
      </div>
      {door && <DangolDoor onClose={() => setDoor(false)} />}
    </>
  );
}

/** 잠긴 칸 귀퉁이의 "단골" 딱지. 꾸미기 화면의 딱지(Figma 252:10116)와 같다 */
function LockBadge({ label }: { label: string }) {
  return (
    <span className={styles.badge} data-lock="" aria-hidden="true">
      <svg width="8" height="10" viewBox="0 0 8 10" fill="none" overflow="visible">
        <ellipse cx="4" cy="4" rx="3" ry="4" stroke="currentColor" strokeWidth="1.3" />
        <rect y="4" width="8" height="6" fill="currentColor" />
      </svg>
      {label}
    </span>
  );
}
