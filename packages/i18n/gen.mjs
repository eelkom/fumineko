import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { LOCALES } from "./src/locales.ts";

// 레이아웃까지 깨졌을 때의 화면은 번역 공급자 밖에서 그려지므로 세 언어의 오류 문구가 함께 필요하다.
// 문구 전체를 브라우저 번들에 싣지 않도록 error 절만 뽑아 둔다. 정본은 messages/*.json이다.
const pick = (locale) => JSON.parse(readFileSync(new URL(`messages/${locale}.json`, import.meta.url), "utf8")).error;
const errors = Object.fromEntries(LOCALES.map((locale) => [locale, pick(locale)]));

mkdirSync(new URL("generated/", import.meta.url), { recursive: true });
writeFileSync(
  new URL("generated/errorMessages.ts", import.meta.url),
  `// pnpm gen이 messages/*.json의 error 절에서 만든다. 손으로 고치지 않는다.\nexport const ERROR_MESSAGES = ${JSON.stringify(errors, null, 2)} as const;\n`,
);
