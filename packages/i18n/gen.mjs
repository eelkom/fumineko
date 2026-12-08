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

// iOS 위젯은 번역 파일을 갖지 않고 앱이 풀어 넘긴 문구를 쓴다. 앱을 한 번도 열지 않아 자료가 없을 때의 한 줄과
// 위젯 고르기 화면의 이름과 설명만 기기 언어로 보여야 하므로 widget 절에서 그것만 풀어 .strings로 낸다.
// 이름은 기본 이름(character.fumi)이고, ICU select는 final 값 하나만 고르는 단순한 꼴이라 여기서 직접 푼다
const hangulFinal = (word) => {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code < 11172 && code % 28 !== 0 ? "consonant" : "other";
};
const selectFinal = (message, final) => {
  const start = message.indexOf("{final, select,");
  if (start < 0) return message;
  let depth = 0;
  let end = start;
  for (; end < message.length; end++) {
    if (message[end] === "{") depth++;
    if (message[end] === "}" && --depth === 0) break;
  }
  const body = message.slice(start + "{final, select,".length, end);
  const options = Object.fromEntries([...body.matchAll(/(\w+)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g)].map((m) => [m[1], m[2]]));
  return selectFinal(message.slice(0, start) + (options[final] ?? options.other) + message.slice(end + 1), final);
};
const strings = (entries) => entries.map(([key, value]) => `"${key}" = ${JSON.stringify(value)};`).join("\n") + "\n";
for (const locale of LOCALES) {
  const messages = JSON.parse(readFileSync(new URL(`messages/${locale}.json`, import.meta.url), "utf8"));
  const name = messages.character.fumi;
  const empty = selectFinal(messages.widget.empty, hangulFinal(name)).replaceAll("{name}", name);
  const folder = new URL(`generated/widget/${locale}.lproj/`, import.meta.url);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL("Localizable.strings", folder), `/* pnpm gen이 messages/${locale}.json의 widget 절에서 만든다. 손으로 고치지 않는다. */\n` + strings([["empty", empty], ...Object.entries(messages.widget.gallery)]));
}
