import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderMe } from "./testUtils";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));
afterEach(cleanup);

describe("오픈소스 고지", () => {
  it("AC-7 후미 탭 오픈소스 고지에 손글씨 글꼴(개구, 클레 원)과 화면 글꼴이 SIL OFL 1.1 표기와 함께 있다", async () => {
    renderMe(createMemoryRepository(), new Date(2026, 10, 28, 9));
    const summary = await screen.findByText("오픈소스 고지");
    const box = summary.closest("details")!;
    for (const name of ["Gaegu", "Klee One", "Noto Sans KR", "Noto Sans JP", "Inter Tight"]) expect(within(box).getByText(name)).toBeTruthy();
    expect(within(box).getByRole("link", { name: "SIL Open Font License 1.1" })).toBeTruthy();
    expect(box.textContent).toContain("SIL Open Font License 1.1에 따라");
  });
});
