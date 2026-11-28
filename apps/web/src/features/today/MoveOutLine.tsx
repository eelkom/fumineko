"use client";

import { encodeHandoff, handoffFor } from "@fumineko/domain";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { analytics } from "@/platform/analytics";
import { handoffLink, outsideBrowserUrl, safariUrl } from "@/shared/keepSafe/keepSafe";
import styles from "@/shared/keepSafe/KeepSafe.module.css";
import { useAppStore } from "@/store/AppStoreProvider";

type How = "chrome" | "line" | "safari";

/** 여는 길마다 버튼 문구 */
const OPEN_LABEL = { chrome: "openChrome", safari: "openSafari", line: "openBrowser" } as const satisfies Record<How, string>;

/** 이 탭에서 옮기기 안내를 남긴 날. 같은 날 다시 그려도 한 번만 남긴다 */
const shownOn = new Set<string>();

/**
 * 앱 안 브라우저에서 처음 봉투를 보낸 날 펼친 쪽지 아래에 오는 옮기기 안내(언제 오는지는 domain keepSafeNotice). 창이나 배너 없이 글과 텍스트 버튼이다.
 * 오늘 봉투를 # 뒤에 담은 이어받기 링크를 바깥 브라우저로 연다. Android는 Chrome, LINE은 바깥 브라우저, iPhone은 Safari로 열고,
 * 앱이 막을 수 있어 링크 복사를 늘 함께 준다. 봉투는 # 뒤에만 있어 서버와 분석으로 가지 않는다.
 */
export function MoveOutLine() {
  const t = useTranslations("keepSafe.moveOut");
  const locale = useLocale();
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const today = useAppStore((s) => s.today);
  const link = useMemo(() => {
    const handoff = handoffFor({ entries, segments }, today);
    return handoff ? handoffLink(location.href, locale, encodeHandoff(handoff)) : null;
  }, [entries, segments, today, locale]);
  const [userAgent] = useState(() => navigator.userAgent);
  // 복사 결과. 앱 안 웹뷰는 클립보드를 막기도 해서, 실패하면 링크를 직접 보여 길게 눌러 복사하게 한다
  const [copy, setCopy] = useState<"idle" | "done" | "failed">("idle");

  useEffect(() => {
    if (shownOn.has(today)) return;
    shownOn.add(today);
    analytics.track("handoff_shown", {});
  }, [today]);

  if (!link) return null;
  const open = openWay(userAgent, link);
  const copyLink = async () => {
    analytics.track("handoff_started", { how: "copy" });
    try {
      await navigator.clipboard.writeText(link);
      setCopy("done");
    } catch {
      setCopy("failed");
    }
  };

  return (
    <div className={styles.moveOut}>
      <p className={styles.lineText}>
        <span>{t("line")}</span>
        <span className={styles.lineWhere}>{t("where")}</span>
      </p>
      <div className={styles.moveOutActions}>
        {open && (
          <a className={styles.how} href={open.url} onClick={() => analytics.track("handoff_started", { how: open.how })}>
            {t(OPEN_LABEL[open.how])}
          </a>
        )}
        <button type="button" className={styles.how} onClick={copyLink}>
          {t("copy")}
        </button>
      </div>
      {copy !== "idle" && (
        <p className={styles.note} role="status">
          {copy === "done" ? t("copied") : t("copyFailed")}
        </p>
      )}
      {copy === "failed" && <p className={styles.address}>{link}</p>}
    </div>
  );
}

/** 이 기기에서 한 번 눌러 바깥 브라우저로 여는 길. 없으면 복사만 준다 */
function openWay(userAgent: string, link: string): { how: How; url: string } | null {
  const outside = outsideBrowserUrl(userAgent, link);
  if (outside) return { how: outside.kind, url: outside.url };
  if (/iPhone|iPad|iPod/.test(userAgent)) return { how: "safari", url: safariUrl(link) };
  return null;
}
