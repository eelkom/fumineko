import { describe, expect, it } from "vitest";
import { FONT_NOTICES, OFL_URL } from "./fontNotices";

describe("오픈소스 라이선스", () => {
  it("AC-7 손글씨 글꼴(개구, 하치마루 팝)과 화면 글꼴을 저작권 표기와 함께 적고 OFL 1.1로 이어진다", () => {
    expect(FONT_NOTICES.map((f) => f.name)).toEqual(["Noto Sans KR", "Noto Sans JP", "Inter Tight", "Gaegu", "Hachi Maru Pop"]);
    for (const f of FONT_NOTICES) expect(f.copyright).toMatch(/Copyright|\(c\)/);
    expect(OFL_URL).toBe("https://openfontlicense.org");
  });
});
