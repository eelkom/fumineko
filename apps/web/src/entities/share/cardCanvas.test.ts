import { describe, expect, it } from "vitest";
import { svgMarkup } from "./cardCanvas";

const NS = "http://www.w3.org/2000/svg";

/** 우체통 글자처럼 style 속성에 변수를 쓴 SVG */
function svgWithText(style: string): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  const text = document.createElementNS(NS, "text");
  text.setAttribute("style", style);
  text.setAttribute("fill", "var(--color-ink)");
  text.textContent = "POST";
  svg.append(text);
  return svg;
}

const parses = (markup: string) => new DOMParser().parseFromString(markup, "image/svg+xml").querySelector("parsererror") === null;

describe("엽서용 SVG 글", () => {
  it("AC-1 변수 값에 큰따옴표가 있어도 이미지로 읽히는 SVG가 된다", () => {
    const values: Record<string, string> = { "--font-family-hand": ' "Gaegu", "Gaegu Fallback", sans-serif', "--color-ink": "#3a1d0f" };
    const markup = svgMarkup(svgWithText("font-family: var(--font-family-hand);"), (name) => values[name] ?? "");
    expect(parses(markup)).toBe(true);
    const text = new DOMParser().parseFromString(markup, "image/svg+xml").querySelector("text");
    expect(text?.getAttribute("style")).toContain('"Gaegu", "Gaegu Fallback"');
    expect(text?.getAttribute("fill")).toBe("#3a1d0f");
  });

  it("값이 없는 변수는 투명으로 바꾼다", () => {
    const markup = svgMarkup(svgWithText(""), () => "");
    expect(new DOMParser().parseFromString(markup, "image/svg+xml").querySelector("text")?.getAttribute("fill")).toBe("transparent");
  });
});
