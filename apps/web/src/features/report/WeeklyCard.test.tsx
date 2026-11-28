import { chooseCharacter, createEntry, createSegment, noteFor, setNotesEnabled, type DomainDeps, type Mood } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository, type WebRepository } from "@/platform/storage";
import { clockAt } from "@/features/today/testUtils";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { WeeklyCard } from "./WeeklyCard";

afterEach(cleanup);

let n = 0;
const deps = (d: number): DomainDeps => ({ now: () => new Date(2026, 10, d, 21), uuid: () => `40000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const on = (d: number, mood: Mood, extra: { isSample?: boolean } = {}) => {
  const deps: DomainDeps = { now: () => new Date(2026, 10, d, 21), uuid: () => `40000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
  return { ...createEntry(deps, { mood }), ...extra };
};
// 2026-11-26 목요일. 이번 주는 11월 22일 일요일부터
const TODAY = new Date(2026, 10, 26, 9);

function renderReport(repo: WebRepository) {
  renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(TODAY))}>
      <WeeklyCard />
    </AppStoreProvider>,
  );
}

const card = (name = "11월 22일부터 오늘까지") => screen.findByRole("article", { name });
const stamps = (root: HTMLElement) =>
  within(within(root).getByRole("list", { name: "이번 주 우표" }))
    .getAllByRole("img")
    .map((el) => el.getAttribute("aria-label"));
// 후미는 11월 15일에 왔다
const arrived = () => createSegment(deps(15), { source: "gift" });

describe("AC-1 이번 주 우표 줄", () => {
  it("AC-1 일요일부터 오늘까지만 우표가 있고 아직 오지 않은 날은 없다", async () => {
    renderReport(createMemoryRepository({ entries: [on(22, 5), on(23, 3), on(25, 4)], segments: [arrived()] }));
    const root = await card();
    expect(within(root).getByText("WEEKLY 11.22 ~ 11.26")).toBeTruthy();
    expect(stamps(root)).toEqual(["11월 22일 일요일, 최고야", "11월 23일 월요일, 그럭저럭", "11월 24일 화요일, 쉬는 날", "11월 25일 수요일, 좋아", "11월 26일 목요일, 오늘, 아직 기록 전"]);
  });

  it("일주일 예시가 보이는 동안 예시 날은 그 기분 우표로 보이지만, 기록한 날 수에는 세지 않는다", async () => {
    renderReport(createMemoryRepository({ entries: [on(22, 5), on(23, 3), on(25, 4), on(24, 2, { isSample: true })], segments: [arrived()] }));
    const root = await card();
    expect(stamps(root)[2]).toBe("11월 24일 화요일, 별로야");
    expect(within(root).getByText("3일")).toBeTruthy();
  });
});

describe("AC-3 가장 최근 쪽지", () => {
  it("AC-3 LATEST NOTE에 이번 주 가장 늦게 기록한 날의 쪽지가 보인다", async () => {
    const entries = [on(22, 5), on(25, 4)];
    renderReport(createMemoryRepository({ entries, segments: [arrived()] }));
    const root = await card();
    expect(within(root).getByText("LATEST NOTE 11.25")).toBeTruthy();
    expect(within(root).getByText(messages.ko.note.items[noteFor(entries, "2026-11-25")!])).toBeTruthy();
  });

  it("쪽지를 껐으면 쪽지 상자가 없다", async () => {
    const off = setNotesEnabled(undefined, false, clockAt(TODAY));
    renderReport(createMemoryRepository({ entries: [on(25, 4)], segments: [arrived()], profiles: [off] }));
    expect(within(await card()).queryByText(/LATEST NOTE/)).toBeNull();
  });
});

describe("AC-4 숫자 둘", () => {
  it("AC-4 숫자는 기록한 날과 지금 허리뿐이고 기분별 개수, 받은 쪽지, 연속, 늘어난 길이가 없다", async () => {
    renderReport(createMemoryRepository({ entries: [on(22, 5), on(25, 4)], segments: [arrived(), createSegment(deps(22), { source: "daily_entry", mood: 5 })] }));
    const root = await card();
    const facts = within(root).getAllByRole("term").map((el) => el.textContent);
    expect(facts).toEqual(["기록한 날", "지금 허리"]);
    expect(within(root).getAllByRole("definition").map((el) => el.textContent)).toEqual(["2일", "10cm"]);
    expect(root.textContent).not.toMatch(/연속|늘어난|받은 쪽지|최고야 1/);
  });
});

describe("AC-5 한 주 내내 쉰 주", () => {
  it("AC-5 쪽지 자리와 첫 숫자 칸이 푹 쉬었다는 말이고 0은 어디에도 없다", async () => {
    renderReport(createMemoryRepository({ entries: [on(16, 3)], segments: [arrived()] }));
    const root = await card();
    expect(within(root).getByText("이번 주는 우체국도 푹 쉬었어.")).toBeTruthy();
    expect(within(root).getByText("이번 주는 푹 쉬었어요.")).toBeTruthy();
    expect(root.textContent).not.toMatch(/(^|\D)0일/);
  });
});

describe("AC-6 지난주", () => {
  it("AC-6 왼쪽 화살표로 지난주 일곱 날을 보고, 이번 주에서는 다음 주 화살표가 흐리게 꺼져 있다", async () => {
    renderReport(createMemoryRepository({ entries: [on(16, 3), on(20, 2)], segments: [arrived()] }));
    const root = await card();
    expect((within(root).getByRole("button", { name: "다음 주 보기" }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(within(root).getByRole("button", { name: "지난주 보기" }));
    const last = await card("11월 15일부터 21일까지");
    expect(within(last).getByText("WEEKLY 11.15 ~ 11.21")).toBeTruthy();
    expect(stamps(last)).toHaveLength(7);
    expect(within(last).getAllByRole("definition")[0]?.textContent).toBe("2일");
    await userEvent.click(within(last).getByRole("button", { name: "다음 주 보기" }));
    expect(await card()).toBeTruthy();
  });
});

describe("쉬는 날이 없는 주와 위기 신호", () => {
  it("AC-5 막 온 주(후미가 오기 전 날과 오늘뿐)는 푹 쉬었다고 하지 않고 첫 편지를 기다리며, 지난주로 가지 않는다", async () => {
    renderReport(createMemoryRepository({ segments: [createSegment(deps(26), { source: "gift" })] }));
    const root = await card();
    expect(within(root).queryByText("이번 주는 푹 쉬었어요.")).toBeNull();
    expect(within(root).queryByText("이번 주는 우체국도 푹 쉬었어.")).toBeNull();
    expect(within(root).getByText("이번 주 첫 편지를 기다려요.")).toBeTruthy();
    expect(within(root).queryByRole("button", { name: "지난주 보기" })).toBeNull();
    expect(root.textContent).not.toMatch(/(^|\D)0일/);
  });

  it("AC-3 가장 늦게 기록한 날이 위기 신호가 보인 날이면 쪽지 상자를 그리지 않는다", async () => {
    const crisis = { ...createEntry(deps(25), { mood: 1, note: "자해" }) };
    renderReport(createMemoryRepository({ entries: [on(22, 5), crisis], segments: [arrived()] }));
    expect(within(await card()).queryByText(/LATEST NOTE/)).toBeNull();
  });

  it("짝꿍 AC-1 짝꿍을 골라도 주간 작은 무대의 긴 몸은 후미다", async () => {
    renderReport(createMemoryRepository({ entries: [on(25, 4)], segments: [arrived()], profiles: [chooseCharacter(undefined, "soba", clockAt(TODAY))] }));
    const svgs = [...(await card()).querySelectorAll("svg[data-character]")];
    expect(svgs.map((svg) => svg.getAttribute("data-character"))).toEqual(["fumi"]);
  });
});
