import { createEntry, createSegment, noteFor, setNotesEnabled, type DomainDeps, type Mood } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository, type WebRepository } from "@/platform/storage";
import { clockAt } from "@/features/today/testUtils";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { MonthlyCard } from "./MonthlyCard";

afterEach(cleanup);

let n = 0;
const at = (d: number): DomainDeps => ({ now: () => new Date(2026, 10, d, 21), random: () => 0.9, uuid: () => `60000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const on = (d: number, mood: Mood, extra: { isSample?: boolean } = {}) => ({ ...createEntry(at(d), { mood }), ...extra });
// 2026-11-26 목요일. 11월 1일은 일요일이라 월요일 시작 달력에서 앞에 빈칸 여섯
const TODAY = new Date(2026, 10, 26, 9);

function renderReport(repo: WebRepository) {
  renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(TODAY))}>
      <MonthlyCard />
    </AppStoreProvider>,
  );
}

const month = () => screen.findByRole("article", { name: "이번 달 돌아보기" });
// 후미는 11월 3일에 왔다(그날 받은 마디)
const seed = (entries = [on(3, 4), on(5, 1), on(24, 5)]) => ({ entries, segments: [createSegment(at(3), { source: "gift" })] });

describe("AC-3 월간 달력", () => {
  it("AC-3 칸마다 날짜와 상태를 읽히고, 후미가 오기 전 날과 기록 전 오늘은 쉬었던 날이 아니다", async () => {
    renderReport(createMemoryRepository(seed()));
    const grid = within(await month()).getByRole("list", { name: "이번 달 달력" });
    const names = within(grid)
      .getAllByRole("listitem")
      .filter((li) => li.getAttribute("aria-hidden") !== "true")
      .map((li) => li.firstElementChild?.getAttribute("aria-label"));
    expect(names).toHaveLength(30);
    expect(names.slice(0, 5)).toEqual([
      "11월 1일 일요일, 만나기 전",
      "11월 2일 월요일, 만나기 전",
      "11월 3일 화요일, 좋아",
      "11월 4일 수요일, 쉬었던 날",
      "11월 5일 목요일, 힘들어",
    ]);
    expect(names[25]).toBe("11월 26일 목요일, 오늘, 아직 기록 전");
    expect(names[26]).toBe("11월 27일 금요일, 앞으로 올 날");
    // 맞춤용 빈칸은 화면 읽기에서 숨긴다
    expect(within(grid).getAllByRole("listitem", { hidden: true }).length - names.length).toBe(6);
  });

  it("AC-3 이번 달 기록한 날, 모은 쪽지, 기분별 개수를 날 단위로 보인다(예시는 뺀다)", async () => {
    renderReport(createMemoryRepository(seed([on(3, 4), on(5, 1), on(24, 5), on(6, 4, { isSample: true })])));
    const card = await month();
    expect(card.textContent).toContain("기록한 날 3일");
    expect(card.textContent).toContain("받은 쪽지 3장");
    expect(within(card).getByText("좋아 1")).toBeTruthy();
    expect(within(card).getByText("힘들어 1")).toBeTruthy();
  });
});

describe("AC-4 달력에서 그날 다시 보기", () => {
  it("AC-4 기록한 날과 쉬었던 날만 누를 수 있다", async () => {
    renderReport(createMemoryRepository(seed()));
    const grid = within(await month()).getByRole("list", { name: "이번 달 달력" });
    const buttons = within(grid).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    // 3일부터 25일까지(기록 셋, 쉬었던 날 스물): 오기 전, 오늘(기록 전), 앞으로 올 날은 누르는 곳이 아니다
    expect(buttons).toHaveLength(23);
    expect(buttons.at(0)).toBe("11월 3일 화요일, 좋아");
    expect(buttons.at(-1)).toBe("11월 25일 수요일, 쉬었던 날");
  });

  it("AC-4 처음엔 안내가 보이고, 기록한 날을 누르면 그날 기분과 쪽지, 그날 기록 링크가 보인다", async () => {
    const data = seed();
    renderReport(createMemoryRepository(data));
    const card = await month();
    expect(within(card).getByText("칸을 누르면 그날 쪽지가 보여요")).toBeTruthy();
    await userEvent.click(within(card).getByRole("button", { name: "11월 24일 화요일, 최고야" }));
    expect(within(card).getByRole("button", { name: "11월 24일 화요일, 최고야" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(card).getByText(messages.ko.note.items[noteFor(data.entries, "2026-11-24")!])).toBeTruthy();
    expect(within(card).getByRole("link", { name: "그날 기록 보기" }).getAttribute("href")).toBe("/ko/app?date=2026-11-24");
  });

  it("AC-4 쉬었던 날을 누르면 쉬었던 날 한 줄이 보이고 링크는 없다", async () => {
    renderReport(createMemoryRepository(seed()));
    const card = await month();
    await userEvent.click(within(card).getByRole("button", { name: "11월 4일 수요일, 쉬었던 날" }));
    expect(within(card).getByText("쉬었던 날이에요")).toBeTruthy();
    expect(within(card).getByText("나도 이날은 푹 잤어.")).toBeTruthy();
    expect(within(card).queryByRole("link", { name: "그날 기록 보기" })).toBeNull();
  });

  it("AC-4 오늘 기록이 있으면 처음부터 오늘이 골라져 있다", async () => {
    renderReport(createMemoryRepository(seed([on(3, 4), on(26, 3)])));
    const card = await month();
    expect(within(card).getByRole("button", { name: "11월 26일 목요일, 그럭저럭" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(card).getByRole("link", { name: "그날 기록 보기" })).toBeTruthy();
  });
});

describe("AC-5 쪽지를 끄면", () => {
  it("AC-5 월간 달력에 쪽지 수와 그날 쪽지가 없다", async () => {
    const data = seed();
    renderReport(createMemoryRepository({ ...data, profiles: [setNotesEnabled(undefined, false, clockAt(TODAY))] }));
    const card = await month();
    expect(card.textContent).not.toContain("받은 쪽지");
    expect(within(card).getByText("칸을 누르면 그날 기분이 보여요")).toBeTruthy();
    await userEvent.click(within(card).getByRole("button", { name: "11월 24일 화요일, 최고야" }));
    expect(within(card).queryByText(messages.ko.note.items[noteFor(data.entries, "2026-11-24")!])).toBeNull();
    expect(within(card).getByRole("link", { name: "그날 기록 보기" })).toBeTruthy();
  });
});
