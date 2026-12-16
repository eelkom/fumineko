import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { HomeMark } from "./HomeMark";

afterEach(cleanup);

describe("후미네 집 간판", () => {
  it.each([
    ["ko", "후미네", "7.5"],
    ["en", "Fumi's", "7.5"],
    ["ja", "ふみの家", "5.5"],
  ] as const)("AC-4 %s 간판은 그 언어의 손글씨 굵게로 쓰고 일본어만 작게 쓴다", (locale, label, size) => {
    renderWithIntl(<svg><HomeMark label={label} /></svg>, locale);
    const text = [...document.querySelectorAll("text")].find((t) => t.textContent === label)!;
    expect(text.style.fontFamily).toBe("var(--font-family-hand)");
    expect([text.getAttribute("font-size"), text.getAttribute("font-weight")]).toEqual([size, "700"]);
  });
});
