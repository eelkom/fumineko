"use client";

import { useTranslations } from "next-intl";
import styles from "./Me.module.css";

/**
 * 사이트가 내려 주는 글꼴과 그 저작권 표기. 모두 SIL Open Font License 1.1이다. 글꼴 이름과 저작권 문장은 고유한 표기라 번역하지 않는다.
 * 저작권 문장은 글꼴 파일의 name 표(nameID 0)에 적힌 그대로다
 */
export const FONT_NOTICES = [
  { name: "Noto Sans KR", copyright: "(c) 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'." },
  { name: "Noto Sans JP", copyright: "(c) 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'." },
  { name: "Inter Tight", copyright: "Copyright 2022 The Inter Project Authors (https://github.com/rsms/inter-tight)" },
  { name: "Gaegu", copyright: "Copyright 2018 The Gaegu Project Authors" },
  { name: "Klee One", copyright: "Copyright 2020 The Klee Project Authors (https://github.com/fontworks-fonts/Klee)" },
] as const;
export const OFL_URL = "https://openfontlicense.org";

/** 후미 탭 맨 아래 오픈소스 고지. 접혀 있다가 누르면 글꼴과 라이선스가 보인다 */
export function LicensesSection() {
  const t = useTranslations("me");
  return (
    <details className={styles.licenses}>
      <summary>{t("licenses")}</summary>
      <p className={styles.muted}>{t("licensesFonts")}</p>
      <ul>
        {FONT_NOTICES.map((f) => (
          <li key={f.name}>
            <b>{f.name}</b> {f.copyright}
          </li>
        ))}
      </ul>
      <a href={OFL_URL} target="_blank" rel="noreferrer">
        SIL Open Font License 1.1
      </a>
    </details>
  );
}
