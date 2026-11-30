"use client";

import { LEGAL_PATHS, type LegalDoc } from "@fumineko/legal/versions";
import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { LEGAL_LINK_LABEL, LEGAL_LINK_ORDER } from "@/shared/lib/legalLinkOrder";
import styles from "./LegalLinks.module.css";

/**
 * 약관과 처리방침 페이지로 가는 링크. 공개 페이지라 웹 앱 밖으로 나가는 보통 링크다.
 * 원문 묶음을 싣지 않도록 `@fumineko/legal/versions`의 경로만 가져온다.
 */
export function LegalLinks({ docs = LEGAL_LINK_ORDER }: { docs?: readonly LegalDoc[] }) {
  const t = useTranslations("legal");
  const lang = useLocale();
  return (
    <nav className={styles.links} aria-label={t("links")}>
      {docs.map((doc) => (
        <a key={doc} href={`/${lang}${LEGAL_PATHS[doc]}`}>
          {t(LEGAL_LINK_LABEL[doc])}
        </a>
      ))}
    </nav>
  );
}

/**
 * 웹 앱 첫 화면(`/[lang]/app`)에서만 보이는 처리방침과 약관 링크. 로그인 심사가 첫 화면에서 처리방침 링크를 찾으므로
 * 저장소를 읽기 전 서버 HTML에도 있어야 해서, 스토어 밖 웹 앱 레이아웃에 두고 주소로 첫 화면인지 가른다.
 */
export function AppHomeLegalLinks() {
  const path = usePathname().replace(/^\/[^/]+/, "");
  if (path !== "/app" && path !== "/app/") return null;
  return <LegalLinks docs={["privacy", "terms"]} />;
}
