"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { KEEP_SAFE_WAYS, outsideBrowserUrl, type KeepSafeWay } from "./keepSafe";
import { AddIcon, MenuIcon, ShareIcon } from "./KeepSafeIcons";
import styles from "./KeepSafe.module.css";

const rich = {
  b: (c: ReactNode) => <b>{c}</b>,
  share: () => <ShareIcon />,
  add: () => <AddIcon />,
  menu: () => <MenuIcon />,
};
/** 한 번에 바깥 브라우저로 여는 링크의 이름 */
const OUTSIDE_LABEL = { chrome: "inApp.openChrome", line: "inApp.openBrowser" } as const;
const STEPS: Record<KeepSafeWay, readonly string[]> = {
  ios: ["s1", "s2", "s3"],
  android: ["s1", "s2", "s3"],
  inApp: ["s1", "s2"],
};

/**
 * 홈 화면에 두는 방법 바텀 시트. 밑줄 탭으로 iPhone, Android, 앱 안 브라우저를 오가고 기기에 맞는 탭을 먼저 연다.
 * 앱 안 브라우저 탭에는 지금 주소를 복사하는 버튼이 있고, Android 웹뷰면 Chrome에서, LINE이면 기본 브라우저에서 여는 링크도 있다. 닫기, Esc, 바깥 막을 누르면 닫힌다.
 * 앱 안 브라우저에서 로그인을 눌러 열면(onLoginHere를 넘기면) 제목과 첫 문장이 로그인 안내로 바뀌고, 바깥 브라우저로 여는 길 아래에
 * 여기서 그대로 로그인하는 버튼이 붙는다. 바깥 브라우저는 권하기만 하고, 거절해도 이 창에서 로그인할 수 있다.
 */
export default function HomeScreenSheet({
  initial,
  name,
  onClose,
  onLoginHere,
}: {
  initial: KeepSafeWay;
  name: string;
  onClose: () => void;
  /** 넘기면 로그인 안내 시트가 되고, 여기서 로그인할게요를 누를 때 부른다 */
  onLoginHere?: () => void;
}) {
  const t = useTranslations("keepSafe");
  const dialog = useRef<HTMLDialogElement>(null);
  const [way, setWay] = useState(initial);
  // 복사 결과. 앱 안 웹뷰는 클립보드를 막기도 해서, 실패하면 주소를 직접 보여 길게 눌러 복사하게 한다
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");
  const titleId = useId();
  // 한 번에 바깥 브라우저로 여는 링크: Android 웹뷰는 Chrome, LINE은 기본 브라우저. 다른 앱 안 브라우저는 없다
  const [outside] = useState(() => outsideBrowserUrl(navigator.userAgent, location.href));
  const panelId = useId();

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal?.();
  }, []);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  };
  // 탭은 화살표 키로 옮기고, 고른 탭만 Tab 키로 닿는다
  const tabs = useRef<HTMLDivElement>(null);
  const moveTab = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = KEEP_SAFE_WAYS[(KEEP_SAFE_WAYS.indexOf(way) + step + KEEP_SAFE_WAYS.length) % KEEP_SAFE_WAYS.length]!;
    setWay(next);
    tabs.current?.querySelector<HTMLButtonElement>(`[data-way="${next}"]`)?.focus();
  };

  // 대화상자 자신이 받은 누름은 막을 누른 것이다(내용은 안쪽 상자가 받으므로 시트의 빈 곳을 눌러도 닫히지 않는다)
  const closeOnBackdrop = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialog.current) dialog.current.close();
  };

  return (
    <dialog ref={dialog} className={styles.sheet} aria-labelledby={titleId} onClose={onClose} onClick={closeOnBackdrop}>
      <div className={styles.sheetBody}>
        <div className={styles.head}>
          <div className={styles.heading}>
            <span className={styles.eyebrow} aria-hidden="true">
              {t("eyebrow")}
            </span>
            <h2 id={titleId} className={styles.title}>
              {onLoginHere ? t("loginTitle") : t("title", { name })}
            </h2>
            <p className={styles.lead}>{onLoginHere ? t("loginLead") : t("lead")}</p>
          </div>
          <button type="button" className={styles.close} aria-label={t("close")} onClick={() => dialog.current?.close()}>
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 4 L16 16 M16 4 L4 16" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
        </div>
        <div ref={tabs} className={styles.tabs} role="tablist" onKeyDown={moveTab}>
          {KEEP_SAFE_WAYS.map((id) => (
            <button key={id} type="button" role="tab" data-way={id} tabIndex={way === id ? 0 : -1} className={styles.tab} aria-selected={way === id} aria-controls={panelId} onClick={() => setWay(id)}>
              {t(`tabs.${id}`)}
            </button>
          ))}
        </div>
        <div id={panelId} role="tabpanel" className={styles.panel} aria-label={t(`tabs.${way}`)}>
          {way === "inApp" && <p className={styles.panelLead}>{t("inApp.lead")}</p>}
          <ol className={styles.steps}>
            {STEPS[way].map((step, i) => (
              <li key={step} className={styles.step}>
                <span className={styles.stepNo}>{i + 1}</span>
                <span>{t.rich(`${way}.${step}`, rich)}</span>
              </li>
            ))}
          </ol>
          {way === "ios" && <p className={styles.note}>{t("ios.note")}</p>}
          {way === "inApp" && (
            <>
              {outside && (
                <a className={styles.copy} href={outside.url}>
                  {t(OUTSIDE_LABEL[outside.kind])}
                </a>
              )}
              <button type="button" className={styles.copy} onClick={copyAddress}>
                {t("inApp.copy")}
              </button>
              <p className={styles.note} role="status">
                {copy === "done" ? t("inApp.copied") : copy === "failed" ? t("inApp.copyFailed") : t("inApp.note")}
              </p>
              {copy === "failed" && <p className={styles.address}>{location.href}</p>}
            </>
          )}
        </div>
        {onLoginHere && (
          <button
            type="button"
            className={styles.loginHere}
            onClick={() => {
              onLoginHere();
              dialog.current?.close();
            }}
          >
            {t("loginHere")}
          </button>
        )}
      </div>
    </dialog>
  );
}
