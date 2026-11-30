import { CANONICAL_LOCALE, LEGAL_PATHS, LEGAL_VERSIONS, legalMarkdown, parseLegal, type LegalBlock, type LegalDoc, type LegalInline, type LegalLocale } from "@fumineko/legal";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { alternatesFor } from "@/seo/publicPages";
import { LEGAL_LINK_LABEL, LEGAL_PAGE_LINKS, legalHref, type LegalLink } from "@/shared/lib/legalLinkOrder";
import styles from "./LegalDocument.module.css";

type Params = Promise<{ lang: string }>;

/** 원문을 블록으로. 첫 블록은 문서 제목(# 한 줄)이고, 블록마다 그 블록이 있는 절 제목(표 이름으로 쓴다)을 붙인다 */
function blocksOf(doc: LegalDoc, lang: LegalLocale) {
  const [title, ...rest] = parseLegal(legalMarkdown(doc, lang));
  if (title?.kind !== "heading") throw new Error(`legal ${doc}.${lang}: first block must be the title`);
  let section = title.text;
  const body = rest.map((block) => {
    if (block.kind === "heading") section = block.text;
    return { block, section };
  });
  return { title: title.text, body };
}

/** 시행일은 날짜만 있는 값이라 시간대를 타지 않게 UTC로 읽고 쓴다 */
const formatDate = (date: string, lang: LegalLocale) =>
  new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

/** 문서 페이지의 제목과 언어별 주소 */
export async function legalMetadata(doc: LegalDoc, params: Params): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(routing.locales, lang)) return {};
  return { title: blocksOf(doc, lang).title, alternates: alternatesFor(lang, LEGAL_PATHS[doc]) };
}

/**
 * 약관, 처리방침, 계정 삭제 안내 페이지. 로그인 없이 읽고 빌드 때 정적으로 만든다.
 * 원문은 `@fumineko/legal`에만 있고, 맨 위에 판과 시행일, 번역이면 한국어판이 정본이라는 한 줄을 둔다.
 */
export async function LegalDocument({ doc, params }: { doc: LegalDoc; params: Params }) {
  const { lang } = await params;
  if (!hasLocale(routing.locales, lang)) notFound();
  setRequestLocale(lang);
  const t = await getTranslations("legal");
  const { title, body } = blocksOf(doc, lang);
  const { version, effectiveDate } = LEGAL_VERSIONS[doc];
  const href = (path: string) => (path.startsWith("/") ? `/${lang}${path}` : path);
  return (
    <main className={styles.page}>
      <article className={styles.doc}>
        <header className={styles.header}>
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.meta}>
            {t("version", { version })}
            <br />
            {t("effective", { date: formatDate(effectiveDate, lang) })}
          </p>
          {lang !== CANONICAL_LOCALE && (
            <p className={styles.notice}>
              {t("translation")}{" "}
              <a href={`/${CANONICAL_LOCALE}${LEGAL_PATHS[doc]}`} hrefLang={CANONICAL_LOCALE}>
                {t("original")}
              </a>
            </p>
          )}
        </header>
        {body.map(({ block, section }, i) => (
          <Block key={i} block={block} href={href} section={section} />
        ))}
      </article>
      <LegalNav current={doc} lang={lang} />
    </main>
  );
}

/** 약관 쪽 페이지 아래의 다른 페이지 링크와 웹 앱으로 돌아가는 링크 */
export async function LegalNav({ current, lang }: { current: LegalLink; lang: string }) {
  const t = await getTranslations("legal");
  return (
    <nav className={styles.nav} aria-label={t("links")}>
      {LEGAL_PAGE_LINKS.filter((other) => other !== current).map((other) => (
        <a key={other} href={legalHref(lang, other)}>
          {t(LEGAL_LINK_LABEL[other])}
        </a>
      ))}
      <a href={`/${lang}/app`}>{t("backToApp")}</a>
    </nav>
  );
}

type Href = (path: string) => string;

function Inline({ parts, href }: { parts: LegalInline[]; href: Href }) {
  return parts.map((p, i) => {
    if (p.kind === "strong") return <strong key={i}>{p.text}</strong>;
    if (p.kind === "link") return <a key={i} href={href(p.href)}>{p.text}</a>;
    return p.text;
  });
}

/** 표는 좁은 화면에서 옆으로 밀어 본다. 밀리는 칸은 키보드로도 닿게 초점을 받고, 이름은 그 표가 있는 절 제목이다 */
function Block({ block, href, section }: { block: LegalBlock; href: Href; section: string }) {
  switch (block.kind) {
    case "heading":
      return block.level === 3 ? <h3 className={styles.h3}>{block.text}</h3> : <h2 className={styles.h2}>{block.text}</h2>;
    case "paragraph":
      return (
        <p>
          <Inline parts={block.content} href={href} />
        </p>
      );
    case "list": {
      const items = block.items.map((item, i) => (
        <li key={i}>
          <Inline parts={item} href={href} />
        </li>
      ));
      return block.ordered ? <ol className={styles.list}>{items}</ol> : <ul className={styles.list}>{items}</ul>;
    }
    case "table":
      return (
        <div className={styles.tableWrap} role="region" aria-label={section} tabIndex={0}>
          <table className={styles.table}>
            <thead>
              <tr>
                {block.head.map((cell, i) => (
                  <th key={i} scope="col">
                    <Inline parts={cell} href={href} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c}>
                      <Inline parts={cell} href={href} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}
