import { CANONICAL_LOCALE, LEGAL_PATHS, LEGAL_VERSIONS, legalMarkdown, parseLegal, type LegalBlock, type LegalDoc, type LegalInline, type LegalLocale } from "@fumineko/legal";
import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { isAppBuild } from "@/platform/buildTarget";
import { alternatesFor } from "@/seo/publicPages";
import { appPath } from "@/shared/lib/appPaths";
import { LEGAL_LINK_LABEL, LEGAL_PAGE_LINKS, legalHref, type LegalLink } from "@/shared/lib/legalLinkOrder";
import { BackHead } from "@/shared/ui/BackHead";
import styles from "./LegalDocument.module.css";

type Params = Promise<{ lang: string }>;

/**
 * 원문을 블록으로. 첫 블록은 문서 제목(# 한 줄)이고, 블록마다 그 블록이 있는 절 제목(표 이름으로 쓴다)을 붙인다.
 * 조(##)마다 목차가 가리킬 id를 붙이고 목차 항목으로 모은다
 */
function blocksOf(doc: LegalDoc, lang: LegalLocale) {
  // 결제는 앱에만 있어 판매자를 밝히는 운영자 정보도 앱 약관에만 붙인다
  const [title, ...rest] = parseLegal(legalMarkdown(doc, lang, { withOperator: isAppBuild }));
  if (title?.kind !== "heading") throw new Error(`legal ${doc}.${lang}: first block must be the title`);
  let section = title.text;
  const toc: { id: string; text: string }[] = [];
  const body: { block: LegalBlock; section: string; id?: string }[] = [];
  for (const block of rest) {
    if (block.kind === "heading") section = block.text;
    if (block.kind === "heading" && block.level === 2) {
      const id = `s${toc.length + 1}`;
      toc.push({ id, text: block.text });
      body.push({ block, section, id });
    } else {
      body.push({ block, section });
    }
  }
  return { title: title.text, body, toc };
}

/** 약관 쪽 페이지의 머리: 뒤로(설정 화면)와 제목 */
export async function LegalHead({ title, lang }: { title: string; lang: string }) {
  const t = await getTranslations("app");
  return <BackHead title={title} backHref={appPath(lang, "/app/me/settings")} backLabel={t("back")} />;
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
 * 약관, 처리방침, 계정 삭제 안내, 특정상거래법 표기 페이지. 로그인 없이 읽고 빌드 때 정적으로 만든다.
 * 원문은 `@fumineko/legal`에만 있다. 머리에 뒤로(설정 화면)와 제목, 그 아래 판과 시행일, 번역이면 한국어판이 정본이라는 한 줄,
 * 그리고 조가 있으면 조마다 가는 목차를 둔다.
 */
export async function LegalDocument({ doc, params }: { doc: LegalDoc; params: Params }) {
  const { lang } = await params;
  if (!hasLocale(routing.locales, lang)) notFound();
  setRequestLocale(lang);
  const t = await getTranslations("legal");
  const { title, body, toc } = blocksOf(doc, lang);
  const { version, effectiveDate } = LEGAL_VERSIONS[doc];
  const href = (path: string) => (path.startsWith("/") ? `/${lang}${path}` : path);
  return (
    <main className={styles.page}>
      <LegalHead title={title} lang={lang} />
      <article className={styles.doc}>
        <header className={styles.header}>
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
        {toc.length > 0 && (
          <nav className={styles.toc} aria-labelledby="toc">
            <h2 id="toc" className={styles.tocTitle}>
              {t("toc")}
            </h2>
            <ol>
              {toc.map((item) => (
                <li key={item.id}>
                  <a href={`#${item.id}`}>{item.text}</a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        {body.map(({ block, section, id }, i) => (
          <Block key={i} block={block} href={href} section={section} id={id} />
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
function Block({ block, href, section, id }: { block: LegalBlock; href: Href; section: string; id?: string | undefined }) {
  switch (block.kind) {
    case "heading":
      return block.level === 3 ? (
        <h3 className={styles.h3}>{block.text}</h3>
      ) : (
        <h2 id={id} className={styles.h2}>
          {block.text}
        </h2>
      );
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
