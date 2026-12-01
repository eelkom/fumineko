import { createEntry, type DomainDeps } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository, type WebRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { EnvelopesScreen } from "./EnvelopesScreen";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me/envelopes" }));
afterEach(cleanup);

let n = 0;
const on = (y: number, m: number, d: number, extra: { note?: string; isSample?: boolean } = {}) => {
  const deps: DomainDeps = { now: () => new Date(y, m - 1, d, 21), uuid: () => `31000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
  return { ...createEntry(deps, { mood: 3 }), ...extra };
};
const TODAY = new Date(2026, 10, 24, 9);

async function renderEnvelopes(repo: WebRepository) {
  renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(TODAY))}>
      <EnvelopesScreen />
    </AppStoreProvider>,
  );
  await screen.findByRole("heading", { level: 1, name: "보낸 봉투" });
}

describe("보낸 봉투 목록 화면", () => {
  it("AC-5 최근 것부터 달마다 묶어 날짜, 기분, 한 줄을 보이고, 줄은 오늘 화면의 그날로 가는 링크다", async () => {
    await renderEnvelopes(createMemoryRepository({ entries: [on(2026, 10, 30), on(2026, 11, 22), on(2026, 11, 24, { note: "산책" }), on(2026, 11, 23, { isSample: true })] }));
    const months = screen.getAllByRole("region");
    expect(months.map((m) => m.querySelector("h2")?.textContent)).toEqual(["11월", "10월"]);
    expect(screen.getByRole("region", { name: "11월" })).toBe(months[0]);
    const links = within(months[0]!).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["24일 화그럭저럭산책", "/ko/app?date=2026-11-24"],
      ["22일 일그럭저럭우표만 붙여 보냈어요", "/ko/app?date=2026-11-22"],
    ]);
    expect(screen.getByText("3통")).toBeTruthy();
    expect(screen.getByRole("link", { name: "뒤로" }).getAttribute("href")).toBe("/ko/app/me");
  });

  it("AC-5 기록이 없으면 안내를 보이고 목록과 개수가 없다", async () => {
    await renderEnvelopes(createMemoryRepository());
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByText(/통$/)).toBeNull();
    expect(screen.getByText(/최근 것부터 쌓여요/)).toBeTruthy();
  });
});
