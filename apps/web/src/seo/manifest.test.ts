import { messages } from "@nobinobi/i18n";
import { describe, expect, it } from "vitest";
import { manifestFor } from "./manifest";

describe("언어별 매니페스트", () => {
  it.each(["ko", "en", "ja"] as const)("%s는 그 언어 이름과 웹 앱 주소로 열고, id와 scope는 세 언어가 같다", (lang) => {
    const m = manifestFor(lang);
    expect(m).toMatchObject({ lang, name: messages[lang].meta.name, start_url: `/${lang}/app`, id: "/app", scope: "/" });
  });
});
