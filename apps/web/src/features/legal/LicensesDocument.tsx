import { messages } from "@fumineko/i18n";
import type { Metadata } from "next";
import { createTranslator, hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { alternatesFor } from "@/seo/publicPages";
import { LICENSES_PATH } from "@/shared/lib/legalLinkOrder";
import { FONT_NOTICES, OFL_URL } from "./fontNotices";
import { LegalHead, LegalNav } from "./LegalDocument";
import styles from "./LegalDocument.module.css";

type Params = Promise<{ lang: string }>;

/** 오픈소스 라이선스 페이지의 제목과 언어별 주소 */
export async function licensesMetadata(params: Params): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(routing.locales, lang)) return {};
  const t = createTranslator({ locale: lang, messages: messages[lang], namespace: "legal" });
  return { title: t("licenses"), alternates: alternatesFor(lang, LICENSES_PATH) };
}

/** 오픈소스 라이선스. 약관 페이지와 같은 머리(뒤로와 제목)로 로그인 없이 읽고 빌드 때 정적으로 만든다. 조가 없어 목차는 없다 */
export async function LicensesDocument({ params }: { params: Params }) {
  const { lang } = await params;
  if (!hasLocale(routing.locales, lang)) notFound();
  setRequestLocale(lang);
  const t = await getTranslations("legal");
  return (
    <main className={styles.page}>
      <LegalHead title={t("licenses")} lang={lang} />
      <article className={styles.doc}>
        <p>{t("licensesFonts")}</p>
        <ul className={styles.list}>
          {FONT_NOTICES.map((f) => (
            <li key={f.name}>
              <strong>{f.name}</strong> {f.copyright}
            </li>
          ))}
        </ul>
        <p>
          <a href={OFL_URL} rel="noreferrer">
            SIL Open Font License 1.1
          </a>
        </p>
      </article>
      <LegalNav current="licenses" lang={lang} />
    </main>
  );
}
