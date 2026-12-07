import { messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderMe } from "./testUtils";

// 첫 앱 빌드: Pro를 미리 보여 주지 않는다. 웹 빌드의 우표첩은 TogetherAndStampBook.test.tsx가 본다
vi.mock("@/platform/billing", () => ({ showsProPreview: false }));
vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));
afterEach(cleanup);

const TODAY = new Date(2026, 10, 28, 9);

describe("앱 빌드의 후미 우표첩", () => {
  it("AC-5 그 계절 우표 칸만 있고 잠긴 칸, 열린 칸 수, 가격 자리 한 줄, 앱 소식이 없다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    const items = within(book).getAllByRole("list")[0]!.querySelectorAll(":scope > li");
    expect([...items].map((li) => li.textContent)).toEqual(["가을 우표선물"]);
    expect(book.querySelector("[data-locked]")).toBeNull();
    expect(book.textContent).not.toContain("1 / 5");
    expect(book.textContent).toContain("가을 우표 한 장은 모두에게 선물이에요.");
    // 계절 안내는 첫 문장만 남고 "앱이 나오면" 문장은 없다
    const hint = messages.ko.me.stampBookHint.replace("{season}", "가을");
    expect(hint.startsWith("가을 우표 한 장은 모두에게 선물이에요.")).toBe(true);
    expect(book.textContent).not.toContain(hint);
    for (const key of ["stampBookFree", "appNews"] as const) expect(book.textContent).not.toContain(messages.ko.me[key]);
    expect(book.textContent).not.toMatch(/앱|인스타그램|잠김/);
  });
});
