import { addDays, createEntry, setNotesEnabled, type DomainDeps, type Entry } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/features/today/testUtils";
import { renderMe } from "./testUtils";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));
afterEach(cleanup);

let n = 0;
const on = (date: string, extra: Partial<Entry> = {}): Entry => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const deps: DomainDeps = { now: () => new Date(y, m - 1, d, 21), uuid: () => `40000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
  return { ...createEntry(deps, { mood: 4 }), ...extra };
};
const TODAY = new Date(2026, 10, 24, 9);
const section = () => screen.findByRole("region", { name: /^받은 답장/ });

describe("받은 답장", () => {
  it("AC-1 간직한 답장이 최근 것부터 날짜와 함께 보이고, 개인 기록 본문은 없다", async () => {
    const entries = [on("2026-11-20", { noteKept: true }), on("2026-11-22"), on("2026-11-24", { noteKept: true, note: "골목 산책" })];
    renderMe(createMemoryRepository({ entries }), TODAY);
    const list = await section();
    const items = within(list).getAllByRole("listitem");
    expect(items.map((li) => li.querySelector("time")?.textContent)).toEqual(["2026년 11월 24일", "2026년 11월 20일"]);
    // 1년 배달이 화면에 없어 첫날 쪽지도 약속 문구가 아니다
    expect(items[1]?.querySelector("p")?.textContent).not.toContain("1년 뒤");
    expect(within(list).getByText("간직한 2장")).toBeTruthy();
    expect(list.textContent).not.toContain("골목 산책");
  });

  it("AC-2 오래된 답장도 개수 제한 없이 모두 보인다", async () => {
    const entries = Array.from({ length: 120 }, (_, i) => on(addDays("2026-07-01", i), { noteKept: true }));
    renderMe(createMemoryRepository({ entries }), TODAY);
    const items = within(await section()).getAllByRole("listitem");
    expect(items).toHaveLength(120);
    expect(items.at(-1)?.querySelector("time")?.textContent).toBe("2026년 7월 1일");
  });

  it("AC-3 간직한 것이 없으면 빈칸 안내가 보인다", async () => {
    renderMe(createMemoryRepository({ entries: [on("2026-11-24")] }), TODAY);
    const list = await section();
    expect(within(list).queryAllByRole("listitem")).toEqual([]);
    expect(within(list).getByText("마음에 드는 후미의 답장을 간직하면 여기 모여요.")).toBeTruthy();
  });

  it("AC-3 쪽지 받기를 꺼도 이미 간직한 답장은 남는다", async () => {
    const profiles = [setNotesEnabled(undefined, false, clockAt(TODAY))];
    renderMe(createMemoryRepository({ entries: [on("2026-11-24", { noteKept: true })], profiles }), TODAY);
    expect(within(await section()).getAllByRole("listitem")).toHaveLength(1);
  });

  it("AC-4 이 칸과 바로 위아래 칸에 결제 안내가 없다", async () => {
    renderMe(createMemoryRepository({ entries: [on("2026-11-24", { noteKept: true })] }), TODAY);
    const list = await section();
    const near = [list.previousElementSibling, list, list.nextElementSibling].map((el) => el?.textContent ?? "").join(" ");
    for (const word of ["Pro", "PRO", "결제", "구독", "가격", "₩", "업그레이드"]) expect(near).not.toContain(word);
  });
});
