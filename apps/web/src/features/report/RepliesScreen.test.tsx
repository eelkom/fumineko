import { addDays, createEntry, setNotesEnabled, type DomainDeps, type Entry } from "@fumineko/domain";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import type { WebRepository } from "@/platform/storage";
import { RepliesScreen } from "./RepliesScreen";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me/replies" }));
afterEach(cleanup);

let n = 0;
const on = (date: string, extra: Partial<Entry> = {}): Entry => {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const deps: DomainDeps = { now: () => new Date(y, m - 1, d, 21), uuid: () => `40000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
  return { ...createEntry(deps, { mood: 4 }), ...extra };
};
const TODAY = new Date(2026, 10, 24, 9);
/** 받은 답장 목록 화면. 머리 아래 본문을 돌려준다 */
async function renderReplies(repo: WebRepository) {
  renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(TODAY))}>
      <RepliesScreen />
    </AppStoreProvider>,
  );
  await screen.findByRole("heading", { level: 1, name: "받은 답장" });
  return document.body;
}

describe("받은 답장 목록 화면", () => {
  it("AC-1 간직한 답장이 최근 것부터 날짜와 함께 보이고, 개인 기록 본문은 없다", async () => {
    const entries = [on("2026-11-20", { noteKept: true }), on("2026-11-22"), on("2026-11-24", { noteKept: true, note: "골목 산책" })];
    const list = await renderReplies(createMemoryRepository({ entries }));
    const items = within(list).getAllByRole("listitem");
    expect(items.map((li) => li.querySelector("time")?.textContent)).toEqual(["11월 24일 화요일", "11월 20일 금요일"]);
    // 1년 배달이 화면에 없어 첫날 쪽지도 약속 문구가 아니다
    expect(items[1]?.querySelector("time")?.nextElementSibling?.textContent).not.toContain("1년 뒤");
    expect(list.textContent).not.toContain("골목 산책");
    // 누르면 그 자리에서 그날 시트가 열린다
    fireEvent.click(within(items[0]!).getByRole("button"));
    expect(await screen.findByRole("dialog", { name: "11월 24일 화요일" })).toBeTruthy();
  });

  it("AC-2 오래된 답장도 개수 제한 없이 모두 보인다", async () => {
    const entries = Array.from({ length: 120 }, (_, i) => on(addDays("2026-07-01", i), { noteKept: true }));
    const items = within(await renderReplies(createMemoryRepository({ entries }))).getAllByRole("listitem");
    expect(items).toHaveLength(120);
    expect(items.at(-1)?.querySelector("time")?.textContent).toBe("7월 1일 수요일");
  });

  it("AC-3 간직한 것이 없으면 빈칸 안내가 보인다", async () => {
    const list = await renderReplies(createMemoryRepository({ entries: [on("2026-11-24")] }));
    expect(within(list).queryAllByRole("listitem")).toEqual([]);
    expect(within(list).getByText("마음에 드는 후미의 답장을 간직하면 여기 모여요.")).toBeTruthy();
  });

  it("AC-3 쪽지 받기를 꺼도 이미 간직한 답장은 남는다", async () => {
    const profiles = [setNotesEnabled(undefined, false, clockAt(TODAY))];
    expect(within(await renderReplies(createMemoryRepository({ entries: [on("2026-11-24", { noteKept: true })], profiles }))).getAllByRole("listitem")).toHaveLength(1);
  });

  it("AC-4 받은 답장 화면에 결제 안내가 없다", async () => {
    const page = await renderReplies(createMemoryRepository({ entries: [on("2026-11-24", { noteKept: true })] }));
    for (const word of ["Pro", "PRO", "결제", "구독", "가격", "₩", "업그레이드"]) expect(page.textContent).not.toContain(word);
  });

  it("AC-3 머리 오른쪽에 간직한 장 수가 있고, 뒤로는 돌아보기로 간다", async () => {
    await renderReplies(createMemoryRepository({ entries: [on("2026-11-20", { noteKept: true }), on("2026-11-24", { noteKept: true })] }));
    expect(screen.getByText("간직한 2장")).toBeTruthy();
    expect(screen.getByRole("link", { name: "뒤로" }).getAttribute("href")).toBe("/ko/app/report");
  });
});
