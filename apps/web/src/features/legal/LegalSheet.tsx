"use client";

import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { LEGAL_LINK_PATH } from "@/shared/lib/legalLinkOrder";
import { afterMotion } from "@/shared/ui/afterMotion";
import styles from "./LegalSheet.module.css";

const LEGAL_PAGE_PATHS = Object.values<string>(LEGAL_LINK_PATH);
/**
 * 화면 끝까지 그리는 앱의 안전 영역과, 연 문서에서 그 값을 받는 변수. 연 문서의 env()는 화면 전체의 값이라고 믿을 수 없고 네이티브도 바깥 문서에만 넣으므로 옮긴다.
 * 바깥 문서가 이미 고른 값(env()와 네이티브가 넣은 값 중 큰 값)이라 iOS와 Android 모두 맞다
 */
const SAFE_AREA = [
  ["--safe-area-top", "--native-safe-area-top"],
  ["--safe-area-bottom", "--native-safe-area-bottom"],
] as const;

/** 앱 안 주소인가. WebKit은 `capacitor:` 주소의 origin을 믿을 수 없어 프로토콜과 호스트로 견준다 */
const isInApp = (url: URL) => url.protocol === location.protocol && url.host === location.host;
/** 앱에 담긴 약관 쪽 페이지인가(`/ko/terms/`, 목차의 `#` 포함) */
const isLegalPage = (url: URL) => isInApp(url) && LEGAL_PAGE_PATHS.includes(url.pathname.replace(/^\/[^/]+/, "").replace(/\/$/, ""));

const linkOf = (e: MouseEvent, selector: string) => (e.target as Element | null)?.closest?.<HTMLAnchorElement>(selector) ?? null;

/**
 * 앱에서 새 창 링크로 연 약관 문서. iOS 웹뷰는 앱 안 주소의 새 창을 열지 못하므로, 약관 쪽 페이지의 새 창 링크를 받아 하던 화면 위에 문서를 덮어 연다.
 * 결제 화면과 동의 창은 뒤에 그대로 있어 고른 것이 남는다. 문서 머리의 뒤로가 닫기다. 바깥 주소의 새 창은 iOS가 Safari로 연다.
 * 웹 빌드는 빈 모듈을 쓴다
 */
export function LegalSheet() {
  const [page, setPage] = useState<{ href: string; name: string } | null>(null);
  useEffect(() => {
    const open = (e: MouseEvent) => {
      const link = linkOf(e, 'a[target="_blank"]');
      if (!link || e.defaultPrevented || !isLegalPage(new URL(link.href))) return;
      e.preventDefault();
      setPage({ href: link.href, name: link.textContent ?? "" });
    };
    document.addEventListener("click", open);
    return () => document.removeEventListener("click", open);
  }, []);
  return page && <Page {...page} onClose={() => setPage(null)} />;
}

function Page({ href, name, onClose }: { href: string; name: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const el = ref.current;
    if (el && !el.open) el.showModal?.();
    return () => before?.focus();
  }, []);

  const close = () => {
    const el = ref.current;
    if (el?.hasAttribute("data-closing")) return;
    el?.setAttribute("data-closing", "");
    afterMotion(el, onClose);
  };

  // 문서를 새로 읽을 때마다(다른 약관 페이지로 간 뒤에도) 그 문서를 잇는다
  const connect = (e: SyntheticEvent<HTMLIFrameElement>) => {
    const doc = e.currentTarget.contentDocument;
    if (!doc) return;
    // 링크를 받기 전에 뒤로를 눌러 앱 화면이 문서 자리에 열렸으면 그때 닫는다
    if (!isLegalPage(new URL(doc.baseURI))) return close();
    const outer = getComputedStyle(document.documentElement);
    for (const [from, to] of SAFE_AREA) doc.documentElement.style.setProperty(to, outer.getPropertyValue(from));
    doc.addEventListener("click", followLink, true);
  };
  const followLink = (e: MouseEvent) => {
    const link = linkOf(e, "a[href]");
    if (!link) return;
    const url = new URL(link.href);
    // 목차와 다른 약관 페이지는 문서 안에서 움직인다
    if (isLegalPage(url)) return;
    // 문서 안의 화면 이동(next/link)보다 먼저 막는다
    e.preventDefault();
    e.stopPropagation();
    // 앱으로 돌아가는 링크는 닫고, 메일과 바깥 주소는 새 창으로 넘겨 iOS가 연다
    if (isInApp(url)) close();
    else window.open(link.href);
  };

  return (
    <dialog
      ref={ref}
      className={styles.screen}
      aria-label={name}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <iframe className={styles.page} src={href} title={name} onLoad={connect} />
    </dialog>
  );
}
