"use client";

import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { useCurrentAppIcon } from "@/entities/appIcon/useCurrentAppIcon";
import { DangolDoor } from "@/entities/dangol/DangolDoor";
import { isSubscription, useDangolStatus } from "@/entities/dangol/useDangolStatus";
import { appIconBridge } from "@/platform/appIcon/appIconBridge";
import { billing } from "@/platform/billing/service";
import type { DangolStatus, RestoreOutcome } from "@/platform/billing/types";
import { storeInText } from "@/platform/shell";
import { appPath } from "@/shared/lib/appPaths";
import { useHasBox } from "@/entities/pet/useHasBox";
import styles from "./Settings.module.css";

/** 복원 결과 줄. 결제 화면의 상태 줄과 같은 문구다 */
const RESTORE_LINE = {
  restored: "dangol.paywall.status.restored",
  none: "dangol.paywall.status.none",
  failed: "dangol.paywall.status.restoreFailed",
} as const satisfies Record<RestoreOutcome, string>;

/**
 * 단골 행의 값: 무료면 무료로 쓰는 중, 평생이면 평생, 구독이면 요금제와 갱신일(해지했으면 끝나는 날).
 * 날짜는 이 기기에서 산 것을 확인했을 때만 붙이고, 기기의 날짜 글로 쓴다(2027년 12월 19일)
 */
function statusText(status: DangolStatus, t: ReturnType<typeof useTranslations>, locale: string): string {
  if (!status.active || !status.plan) return t("settings.dangol.free");
  if (status.plan === "lifetime") return t("settings.dangol.lifetime");
  const plan = t(status.plan === "yearly" ? "dangol.paywall.yearly" : "dangol.paywall.monthly");
  // 계정 기록의 시각은 만료에 하루를 더한 것이라 갱신일이 아니다
  if (status.source !== "store" || !status.periodEndsAt) return plan;
  const date = new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric" }).format(status.periodEndsAt);
  return t(status.willRenew ? "settings.dangol.renews" : "settings.dangol.ends", { plan, date });
}

/** 이 기기의 스토어에서 관리할 구독인가. 다른 기기에서 사서 계정 기록으로 열렸으면 여기서 관리할 수 없다 */
const managedHere = (status: DangolStatus | null) => isSubscription(status) && status?.source === "store";

/** 이름 왼쪽, 흐린 값 오른쪽. 이동하는 줄이면 값 뒤에 꺾쇠가 붙는다 */
function RowText({ label, value, go }: { label: string; value: string; go: boolean }) {
  return (
    <>
      <span>{label}</span> <span className={go ? `${styles.value} ${styles.go}` : styles.value}>{value}</span>
    </>
  );
}

/**
 * 앱 설정의 단골 묶음(Figma 256:24507, 256:24549). 결제할 수 있는 앱에만 있다.
 * 무료면 단골 행(누르면 단골 결제 화면)과 구매 복원, 구독 단골이면 요금제와 갱신일, 구독 관리(스토어의 구독 화면), 구매 복원,
 * 평생 단골이면 평생과 구매 복원이다. 아이콘을 바꿀 수 있는 기기면 앱 아이콘 행이, 단골 상자에 넣어 둔 것이 있으면 단골 상자 행이 구매 복원 위에 있다.
 * 복원 결과는 묶음 아래 한 줄로 알린다
 */
export function DangolSection() {
  if (!billing.available) return null;
  return <DangolRows />;
}

function DangolRows() {
  const t = useTranslations();
  const { status, apply, refresh } = useDangolStatus();
  const [busy, setBusy] = useState(false);
  const [line, setLine] = useState<RestoreOutcome | null>(null);
  const locale = useLocale();
  // 단골 상자 행은 넣어 둔 옷과 마당이 있을 때만 있다
  const boxed = useHasBox();

  async function restore() {
    if (busy) return;
    setBusy(true);
    setLine(null);
    const result = await billing.restore();
    // 복원하지 못했으면 지금 상태를 그대로 둔다(결제한 단골이 무료로 보이지 않게)
    if (result.outcome !== "failed") apply(result.status);
    setLine(result.outcome);
    setBusy(false);
  }

  return (
    <section className={styles.group} aria-labelledby="settings-dangol">
      <h2 id="settings-dangol" className={styles.groupName}>
        {t("settings.dangol.title")}
      </h2>
      <ul className={styles.rows}>
        <li>
          <DangolRow status={status} onClosed={refresh} />
        </li>
        {managedHere(status) && billing.manageUrl && (
          <li>
            <a className={styles.row} href={billing.manageUrl}>
              <RowText label={t("settings.dangol.manage")} value={t("settings.dangol.manageValue", { store: storeInText() })} go />
            </a>
          </li>
        )}
        {appIconBridge.available && (
          <li>
            <AppIconRow />
          </li>
        )}
        {boxed && (
          <li>
            <Link className={`${styles.row} ${styles.go}`} href={appPath(locale, "/app/me/decorate/box")}>
              {t("settings.dangol.box")}
            </Link>
          </li>
        )}
        <li>
          <button type="button" className={`${styles.row} ${styles.go}`} onClick={() => void restore()} disabled={busy} aria-busy={busy}>
            {t("settings.dangol.restore")}
          </button>
        </li>
      </ul>
      <p className={styles.note} role="status">
        {line && t(RESTORE_LINE[line], { store: storeInText() })}
      </p>
    </section>
  );
}

/**
 * 단골 행. 상태를 받기 전에는 값 없이 누를 수 없고, 무료면 결제 화면을 열고(닫으면 상태를 다시 묻는다),
 * 이 기기에서 산 구독이면 스토어의 구독 화면으로 가며, 평생이거나 다른 기기에서 산 구독이면 값만 보인다. 결제 화면은 열린 동안 상태가 바뀌어도 닫히지 않는다
 */
function DangolRow({ status, onClosed }: { status: DangolStatus | null; onClosed: () => void }) {
  const [door, setDoor] = useState(false);
  return (
    <>
      <RowBody status={status} onOpen={() => setDoor(true)} />
      {door && (
        <DangolDoor
          onClose={() => {
            setDoor(false);
            onClosed();
          }}
        />
      )}
    </>
  );
}

function RowBody({ status, onOpen }: { status: DangolStatus | null; onOpen: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const label = t("settings.dangol.row");
  if (!status) return <p className={`${styles.row} ${styles.static}`}>{label}</p>;
  const value = statusText(status, t, locale);
  if (!status.active) {
    return (
      <button type="button" className={styles.row} aria-haspopup="dialog" onClick={onOpen}>
        <RowText label={label} value={value} go />
      </button>
    );
  }
  if (managedHere(status) && billing.manageUrl) {
    return (
      <a className={styles.row} href={billing.manageUrl}>
        <RowText label={label} value={value} go />
      </a>
    );
  }
  return (
    <p className={`${styles.row} ${styles.static}`}>
      <RowText label={label} value={value} go={false} />
    </p>
  );
}

/** 앱 아이콘 행. 값은 지금 홈 화면 아이콘 이름이고(기기에 묻는 동안은 비어 있다), 누르면 앱 아이콘 화면으로 간다 */
function AppIconRow() {
  const t = useTranslations();
  const locale = useLocale();
  const [icon] = useCurrentAppIcon();
  return (
    <Link className={styles.row} href={appPath(locale, "/app/me/settings/icon")}>
      <RowText label={t("settings.dangol.appIcon")} value={icon ? t(`settings.appIcon.names.${icon}`) : ""} go />
    </Link>
  );
}
