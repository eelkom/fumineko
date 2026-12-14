import { createEntry, type DomainDeps } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { ReportScreen } from "./ReportScreen";
import { clockAt } from "@/test/clock";

afterEach(cleanup);

const TODAY = new Date(2026, 10, 26, 9);
const deps: DomainDeps = { now: () => TODAY, uuid: () => "70000000-0000-4000-8000-000000000001" };

function renderReport(entries = [createEntry(deps, { mood: 4 })]) {
  const repo = createMemoryRepository({ entries });
  const store = createAppStore(repo, clockAt(TODAY));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <ReportScreen />
    </AppStoreProvider>,
  );
}

describe("돌아보기는 월간 하나", () => {
  it("AC-2 탭 머리 아래 바로 월간이 열리고 주간 탭은 없다", async () => {
    renderReport();
    expect(await screen.findByRole("heading", { level: 1, name: "돌아보기" })).toBeTruthy();
    expect(await screen.findByRole("article", { name: "11월의 후미" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
  });
});

let n = 0;
const on = (d: number, extra: { isSample?: boolean; noteKept?: true; deletedAt?: string } = {}) => ({
  ...createEntry({ now: () => new Date(2026, 10, d, 21), uuid: () => `71000000-0000-4000-8000-${String(++n).padStart(12, "0")}` }, { mood: 3 }),
  ...extra,
});

describe("AC-3 받은 답장과 보낸 봉투 줄", () => {
  it("AC-3 돌아보기 맨 아래 줄이 각 목록 화면으로 가고, 예시와 지운 기록은 세지 않는다", async () => {
    renderReport([on(22, { noteKept: true }), on(24), on(23, { isSample: true }), on(21, { deletedAt: "2026-11-21T22:00:00.000Z" })]);
    const rows = await screen.findByRole("navigation", { name: "내 기록" });
    expect(within(rows).getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["받은 답장 간직한 1장", "/ko/app/me/replies"],
      ["보낸 봉투 2통", "/ko/app/me/envelopes"],
    ]);
  });

  it("AC-3 기록이 없어도 줄은 있다", async () => {
    renderReport([]);
    const rows = await screen.findByRole("navigation", { name: "내 기록" });
    expect(within(rows).getAllByRole("link").map((a) => a.textContent)).toEqual(["받은 답장 간직한 0장", "보낸 봉투 0통"]);
  });
});
