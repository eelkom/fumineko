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
import { MonthlyCard } from "./MonthlyCard";

afterEach(cleanup);

let n = 0;
const at = (d: number): DomainDeps => ({ now: () => new Date(2026, 10, d, 21), uuid: () => `60000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const on = (d: number, mood: Mood, extra: { isSample?: boolean } = {}) => ({ ...createEntry(at(d), { mood }), ...extra });
// 2026-11-26 목요일. 11월 1일은 일요일이라 일요일 시작 담장에서 앞 빈칸이 없다
const TODAY = new Date(2026, 10, 26, 9);

function renderReport(repo: WebRepository) {
  renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(TODAY))}>
      <MonthlyCard />
    </AppStoreProvider>,
  );
}

const month = () => screen.findByRole("article", { name: "11월의 후미" });
// 후미는 11월 3일에 왔다(그날 받은 마디)
const seed = (entries = [on(3, 4), on(5, 1), on(24, 5)]) => ({ entries, segments: [createSegment(at(3), { source: "gift" })] });
const blocks = (root: HTMLElement, name = "11월 달력") => within(root).getByRole("list", { name });
const labels = (root: HTMLElement, name?: string) =>
  within(blocks(root, name))
    .getAllByRole("listitem")
    .filter((li) => li.getAttribute("aria-hidden") !== "true")
    .map((li) => li.firstElementChild?.getAttribute("aria-label"));

describe("AC-2 담장 달력", () => {
  it("AC-2 일요일에 시작해 1일부터 말일까지 블록이고, 남는 블록은 꽃 블록이며, 칸마다 상태를 읽힌다", async () => {
    renderReport(createMemoryRepository(seed()));
    const root = await month();
    const items = [...blocks(root).querySelectorAll("li")];
    expect(items).toHaveLength(35);
    expect(items.filter((li) => li.getAttribute("aria-hidden") === "true")).toHaveLength(5);
    const names = labels(root);
    expect(names).toHaveLength(30);
    expect(names.slice(0, 5)).toEqual(["11월 1일 일요일, 만나기 전", "11월 2일 월요일, 만나기 전", "11월 3일 화요일, 좋아", "11월 4일 수요일, 쉬는 날", "11월 5일 목요일, 힘들어"]);
    expect(names.slice(25, 27)).toEqual(["11월 26일 목요일, 오늘, 아직 기록 전", "11월 27일 금요일, 아직 오지 않은 날"]);
  });

  it("AC-3 후미는 오늘 요일 열 위에 있고 그 요일만 굵으며, 오늘 기록 전에는 봉인이 비어 있다", async () => {
    renderReport(createMemoryRepository(seed()));
    const root = await month();
    const wall = blocks(root).parentElement!;
    expect(wall.style.getPropertyValue("--col")).toBe("4");
    expect(within(wall).getByText("목").className).toContain("capToday");
    expect(within(wall).getByText("수").className).toBe("");
    expect([...wall.querySelectorAll(`svg[viewBox="171.5 0 92 72"] circle`)].at(-1)?.getAttribute("fill")).toBe("var(--color-rest)");
  });

  it("AC-1 머리와 두 다리는 오늘 요일 열 가운데에 함께 서고, 꼬리를 돌려도 다리는 그 자리다", async () => {
    renderReport(createMemoryRepository(seed()));
    const wall = blocks(await month()).parentElement!;
    // 머리 상자(92px)와 다리 상자(120px)의 왼쪽은 모두 열 가운데에서 46px 앞, 뒤집기 기준도 46px
    const css = (cls: string) => [...wall.querySelectorAll("svg")].find((el) => el.getAttribute("class")?.includes(cls))!;
    expect(css("peekBack").getAttribute("viewBox")).toBe("171.5 0 92 72");
    expect(css("legs").getAttribute("viewBox")).toBe("171.5 300 120 46");
    expect(wall.getAttribute("data-tail")).toBe("left");
  });

  it("AC-3 오늘 기록하면 봉인이 그날 기분 색이 된다", async () => {
    renderReport(createMemoryRepository({ ...seed(), entries: [...seed().entries, on(26, 3)] }));
    const wall = blocks(await month()).parentElement!;
    expect([...wall.querySelectorAll(`svg[viewBox="171.5 0 92 72"] circle`)].at(-1)?.getAttribute("fill")).toBe("var(--color-mood-3)");
  });

  it("AC-4 요약은 맡긴 편지 한 줄뿐이고, 범례는 그달 나온 기분 이름만 숫자 없이 보인다", async () => {
    renderReport(createMemoryRepository(seed([on(3, 4), on(5, 1), on(24, 5), { ...on(6, 2), isSample: true }])));
    const root = await month();
    expect(within(root).getByText("편지 3통을 맡겼어요.")).toBeTruthy();
    const legend = within(root).getByRole("list", { name: "11월에 나온 기분" });
    expect(within(legend).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["힘들어", "좋아", "최고야"]);
    // 길이는 아래 지나온 길만 말한다. 달력 부분에는 연속, 늘어난 길이, cm가 없다
    const calendarPart = root.textContent!.replace(within(root).getByRole("region", { name: "지나온 길" }).textContent!, "");
    expect(calendarPart).not.toMatch(/연속|늘어난|\d+cm/);
  });
});

describe("AC-5 고른 날 보기", () => {
  it("AC-5 오늘이 비었으면 가장 최근 기록한 날이 골라져 그날 쪽지와 기록 링크가 보인다", async () => {
    renderReport(createMemoryRepository(seed()));
    const root = await month();
    const day24 = within(root).getByRole("button", { name: "11월 24일 화요일, 최고야" });
    expect(day24.getAttribute("aria-pressed")).toBe("true");
    expect(within(root).getByText("NOTE 11.24")).toBeTruthy();
    expect(within(root).getByRole("link", { name: "그날 기록 보기" }).getAttribute("href")).toBe("/ko/app?date=2026-11-24");
  });

  it("AC-5 쉬는 날을 누르면 후미의 짧은 말만 보이고 링크는 없다", async () => {
    renderReport(createMemoryRepository(seed()));
    const root = await month();
    await userEvent.click(within(root).getByRole("button", { name: "11월 4일 수요일, 쉬는 날" }));
    expect(within(root).getByText("11.4")).toBeTruthy();
    expect(within(root).getByText("그날은 우체국도 쉬었어.")).toBeTruthy();
    expect(within(root).queryByRole("link", { name: "그날 기록 보기" })).toBeNull();
  });

  it("AC-5 오늘 기록이 있으면 처음부터 오늘이 골라져 있고, 만나기 전 날과 앞으로 올 날은 누를 수 없다", async () => {
    renderReport(createMemoryRepository({ ...seed(), entries: [...seed().entries, on(26, 3)] }));
    const root = await month();
    expect(within(root).getByRole("button", { name: "11월 26일 목요일, 그럭저럭" }).getAttribute("aria-pressed")).toBe("true");
    expect(within(root).queryByRole("button", { name: /11월 1일/ })).toBeNull();
    expect(within(root).queryByRole("button", { name: /11월 27일/ })).toBeNull();
  });

  it.each([
    ["soba", "11월의 소바"],
    ["pote", "11월의 포테"],
    ["yuzu", "11월의 유즈"],
  ] as const)("AC-3 친구 %s는 후미의 목줄, 봉투, 꼬리 대신 제 목 장식과 꼬리를 쓴다", async (character, title) => {
    const profile = chooseCharacter(undefined, character, clockAt(TODAY));
    renderReport(createMemoryRepository({ ...seed(), profiles: [profile] }));
    const root = await screen.findByRole("article", { name: title });
    const peek = [...blocks(root).parentElement!.querySelectorAll('svg[viewBox="171.5 0 92 72"]')];
    // 후미의 목줄(빨강)과 봉투 봉인은 없다
    expect(peek.flatMap((svg) => [...svg.querySelectorAll('[stroke="var(--color-collar)"], rect')])).toHaveLength(0);
    expect(peek[1]!.querySelectorAll("circle")).toHaveLength(0);
    // 꼬리도 제 꼬리다. 후미 꼬리의 점선 줄무늬가 없다
    const legs = blocks(root).parentElement!.querySelector('svg[viewBox="171.5 300 120 46"]')!;
    expect(legs.querySelectorAll("[stroke-dasharray]")).toHaveLength(0);
    expect(legs.querySelectorAll("[data-leg]")).toHaveLength(2);
  });

  it("쪽지를 껐으면 고른 날에 쪽지 대신 그날 기분이 보인다", async () => {
    const off = setNotesEnabled(undefined, false, clockAt(TODAY));
    renderReport(createMemoryRepository({ ...seed(), profiles: [off] }));
    const root = await month();
    const expected = messages.ko.note.items[noteFor([on(24, 5)], "2026-11-24")!];
    expect(within(root).queryByText(expected)).toBeNull();
    expect(within(root).getByText("최고야", { selector: "p" })).toBeTruthy();
  });
});

describe("AC-6 지난달", () => {
  // 후미는 10월 20일에 왔다
  const october = () => ({ ...seed(), segments: [createSegment({ now: () => new Date(2026, 9, 20, 21), uuid: () => "60000000-0000-4000-8000-0000000000f0" }, { source: "gift" })] });

  it("AC-6 화살표로 지난달을 보고, 이번 달에서는 다음 달 화살표가 없으며, 후미가 온 달보다 앞으로는 가지 않는다", async () => {
    renderReport(createMemoryRepository(october()));
    const root = await month();
    expect(within(root).queryByRole("button", { name: "다음 달 보기" })).toBeNull();
    await userEvent.click(within(root).getByRole("button", { name: "지난달 보기" }));
    const oct = await screen.findByRole("article", { name: "10월의 후미" });
    expect(labels(oct, "10월 달력")).toHaveLength(31);
    expect(within(oct).getByText("아직 맡긴 편지가 없어요.")).toBeTruthy();
    expect(within(oct).queryByRole("button", { name: "지난달 보기" })).toBeNull();
    await userEvent.click(within(oct).getByRole("button", { name: "다음 달 보기" }));
    expect(await month()).toBeTruthy();
  });

  it("AC-6 후미가 이번 달에 왔으면 지난달 화살표가 없다", async () => {
    renderReport(createMemoryRepository(seed()));
    expect(within(await month()).queryByRole("button", { name: "지난달 보기" })).toBeNull();
  });
});

describe("월간 카드 공유", () => {
  it("AC-1 기록이 있는 달은 제목 줄의 카드로 공유가 시트를 열고, 닫으면 닫힌다", async () => {
    renderReport(createMemoryRepository(seed()));
    const user = userEvent.setup();
    await user.click(within(await month()).getByRole("button", { name: "카드로 공유" }));
    const sheet = await screen.findByRole("dialog", { name: "11월 카드 공유" });
    expect(within(sheet).getByRole("tab", { name: "스토리 9:16" }).getAttribute("aria-selected")).toBe("true");
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-1 기록이 없는 달에는 카드로 공유가 없다", async () => {
    renderReport(createMemoryRepository({ entries: [], segments: [createSegment(at(3), { source: "gift" })] }));
    expect(within(await month()).queryByRole("button", { name: "카드로 공유" })).toBeNull();
  });
});
