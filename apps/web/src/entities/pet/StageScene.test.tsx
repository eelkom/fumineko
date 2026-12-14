import { cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { StageScene } from "./StageScene";

afterEach(cleanup);

describe("꾸미기 미리보기 무대", () => {
  it("AC-2 골목 땅 선이 Figma 꾸미기 미리보기처럼 무대 위에서 206이고, 마당 테마의 눈은 그 땅 선까지 내린다", () => {
    renderWithIntl(<StageScene sky="day" glow={false} wear={{ yard: "snow" }} still />);
    expect(document.querySelector("[data-part='ground']")?.getAttribute("y1")).toBe("206");
    expect(document.querySelector("[data-part='houses']")?.getAttribute("transform")).toBe("translate(5 111)");
    const flake = document.querySelector<HTMLElement>("[class*='flake']")!;
    expect(parseFloat(flake.style.top) + parseFloat(flake.style.getPropertyValue("--fall-to"))).toBe(206);
  });
});
