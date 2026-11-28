import { describe, expect, it } from "vitest";
import { ERROR_MESSAGES } from "../generated/errorMessages";
import { LOCALES, messages } from "../src";

const keys = (obj: object, prefix = ""): string[] =>
  Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "object" && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
// 자리표시자는 {이름} 또는 {이름, 형식 ...}이다. 복수형 갈래 안의 글({Starting today})은 세지 않는다.
// 갈래 글이 영문 한 단어({Today})면 자리표시자로 세어 언어 사이가 달라 보이므로, 갈래 글은 두 단어 이상으로 쓴다
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\s*[,}]/g)].map((m) => m[1]).sort();
// t.rich가 그리는 태그(<aside>{mood}</aside>). 언어마다 같은 태그를 써야 화면이 같은 모양으로 그린다
const tags = (s: string) => [...s.matchAll(/<(\w+)>/g)].map((m) => m[1]).sort();
const at = (obj: object, path: string) =>
  path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], obj) as string;

describe("문구", () => {
  const base = keys(messages.ko).sort();

  it.each(LOCALES)("%s는 한국어와 같은 키를 모두 가진다", (locale) => {
    expect(keys(messages[locale]).sort()).toEqual(base);
  });

  it.each(LOCALES)("%s는 한국어와 같은 자리표시자와 태그를 쓰고 빈 문구가 없다", (locale) => {
    for (const key of base) {
      const text = at(messages[locale], key);
      expect(text.trim(), key).not.toBe("");
      expect(placeholders(text), key).toEqual(placeholders(at(messages.ko, key)));
      expect(tags(text), key).toEqual(tags(at(messages.ko, key)));
    }
  });

  it("문구에 em dash·en dash를 쓰지 않는다", () => {
    expect(JSON.stringify(messages)).not.toMatch(/[–—]/);
  });

  it("AC-1 문구에 가운뎃점을 쓰지 않는다", () => {
    expect(JSON.stringify(messages)).not.toContain("\u00b7");
  });

  it("AC-2 AC-3 앱 이름과 친구 이름이 언어마다 정한 표기이고, 워드마크는 세 언어 모두 FUMINEKO다", () => {
    const expected = {
      ko: { name: "후미냥이", character: { fumi: "후미", soba: "소바", pote: "포테", yuzu: "유즈" } },
      ja: { name: "ふみねこ", character: { fumi: "ふみ", soba: "そば", pote: "ぽて", yuzu: "ゆず" } },
      en: { name: "Fumineko", character: { fumi: "Fumi", soba: "Soba", pote: "Pote", yuzu: "Yuzu" } },
    } as const;
    for (const locale of LOCALES) {
      expect(messages[locale].meta.name, locale).toBe(expected[locale].name);
      expect(messages[locale].meta.wordmark, locale).toBe("FUMINEKO");
      expect(messages[locale].character, locale).toEqual(expected[locale].character);
    }
  });

  it("AC-4 화면 문구에 품종명을 쓰지 않는다", () => {
    const breeds = /닥스|코기|먼치킨|오리엔탈|dachs|corgi|munchkin|oriental|ダックス|コーギー|マンチカン|オリエンタル/i;
    for (const locale of LOCALES) for (const key of base) expect(at(messages[locale], key), `${locale} ${key}`).not.toMatch(breeds);
  });

  it.each(LOCALES)("AC-4 %s는 연속 기록이 0일이면 숫자 대신 다시 시작 문구를 둔다", (locale) => {
    for (const key of ["me.days"]) expect(at(messages[locale], key), key).toMatch(/=0 \{[^}#]+\}/);
  });

  it.each(LOCALES)("%s의 한 줄 질문 순서가 한국어와 같다", (locale) => {
    expect(Object.keys(messages[locale].prompts)).toEqual(Object.keys(messages.ko.prompts));
  });

  // 사용자는 후미에게 봉투를 보낸다. 편지와 답장은 후미가 쓰는 것에만 쓴다
  const ENTRY_KEYS = ["coach", "notePlaceholder", "noteOptional", "noteLabel", "leave", "doneTitle", "noNote", "editTitle", "save"] as const;
  const LETTER_WORDS: Record<(typeof LOCALES)[number], RegExp> = { ko: /편지|답장/, en: /letter|reply/i, ja: /手紙|返事/ };

  it.each(LOCALES)("AC-5 %s 오늘 기록 칸은 사용자에게 편지를 쓰라고 하지 않는다", (locale) => {
    for (const key of ENTRY_KEYS) expect(messages[locale].today[key], key).not.toMatch(LETTER_WORDS[locale]);
  });

  it("AC-1 AC-4 봉투 문구가 언어마다 정한 표기다", () => {
    const pick = (locale: (typeof LOCALES)[number]) => {
      const { coach, notePlaceholder, noteOptional, leave, noNote, editTitle } = messages[locale].today;
      return { coach, notePlaceholder, noteOptional, leave, noNote, editTitle, entries: messages[locale].me.entries };
    };
    expect(pick("ko")).toEqual({
      coach: "오늘 기분에 맞는 우표를 하나 붙여 보세요",
      notePlaceholder: "봉투에 한 줄 적어도 돼요",
      noteOptional: "우표만 붙여도 닿아요",
      leave: "{name}에게 보내기",
      noNote: "우표만 붙여 보냈어요",
      editTitle: "오늘 봉투 고치기",
      entries: "보낸 봉투",
    });
    expect(messages.ko.today.doneTitle).toBe("오늘 보낸 봉투 <aside>{mood}</aside>");
    expect(messages.ja.today.leave).toBe("{name, select, other {ポストに入れる}}");
    expect(messages.en.today.leave).toBe("Send to {name}");
  });

  it("오류 화면 묶음이 각 언어의 error 문구와 같다(pnpm gen을 돌렸는지)", () => {
    expect(ERROR_MESSAGES).toEqual(Object.fromEntries(LOCALES.map((locale) => [locale, messages[locale].error])));
  });
});
