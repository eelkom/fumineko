import { chooseCharacter, createEntry, createSegment, noteFor, restToday, setNotesEnabled, type DomainDeps, type Mood } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository, type WebRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { MonthlyCard } from "./MonthlyCard";
import { WallCardArt } from "./WallCalendar";
import { CARD_ART_PARTS } from "@/entities/share/drawMonthCard";
import { clockAt } from "@/test/clock";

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
  it("AC-2 일요일에 시작해 1일부터 말일까지 칸이고, 남는 칸은 비어 있으며, 칸마다 상태를 읽힌다", async () => {
    renderReport(createMemoryRepository(seed()));
    const root = await month();
    const items = [...blocks(root).querySelectorAll("li")];
    expect(items).toHaveLength(35);
    expect(items.filter((li) => li.getAttribute("aria-hidden") === "true")).toHaveLength(5);
    const names = labels(root);
    expect(names).toHaveLength(30);
    expect(names.slice(0, 5)).toEqual(["11월 1일 일요일, 만나기 전", "11월 2일 월요일, 만나기 전", "11월 3일 화요일, 좋아", "11월 4일 수요일, 쉬는 날", "11월 5일 목요일, 힘들어"]);
    expect(names.slice(25, 27)).toEqual(["11월 26일 목요일, 오늘, 아직 기록 전", "11월 27일 금요일, 아직 오지 않은 날"]);
    // 남는 칸에는 아무것도 없다(꽃 블록 없음)
    expect(items.filter((li) => li.getAttribute("aria-hidden") === "true").every((li) => li.childElementCount === 0)).toBe(true);
  });

  it("AC-2 하늘 골목 띠와 갓돌, 블록 테두리 없이 요일 줄 위와 달력 아래에 끝이 둥근 갈색 담장 선이 있다", async () => {
    renderReport(createMemoryRepository(seed()));
    const root = await month();
    // 골목 그림(지붕선, 하늘)의 SVG가 없고 달력 안 SVG는 후미 머리, 위아래 담장 선, 앞발, 다리뿐이다
    const wall = blocks(root).parentElement!;
    expect([...wall.parentElement!.children]).toEqual([wall]);
    expect([...wall.querySelectorAll(":scope > svg")].map((el) => el.getAttribute("class")?.match(/peekBack|wallLine|peekFront|legs/)?.[0])).toEqual(["peekBack", "wallLine", "wallLine", "peekFront", "legs"]);
    // 담장 선은 끝이 둥근 갈색 선이고 굵기는 테두리와 같은 --line(2)이다
    for (const path of wall.querySelectorAll("svg[data-place] path")) {
      expect([path.getAttribute("stroke"), path.getAttribute("stroke-linecap")]).toEqual(["var(--color-brown)", "round"]);
    }
    const css = readFileSync("src/features/report/WallCalendar.module.css", "utf8");
    const rule = (sel: string) => css.slice(css.indexOf(`${sel} {`), css.indexOf("}", css.indexOf(`${sel} {`)));
    expect(css).toMatch(/--line: 2px;/);
    expect(rule(".wallLine path")).toMatch(/stroke-width: var\(--line\)/);
    // 곧은 테두리는 선 자리만 지키고 보이지 않는다
    expect(rule(".weekdays")).toMatch(/border-top: var\(--line\) solid transparent/);
    expect(rule(".days")).toMatch(/border-bottom: var\(--line\) solid transparent/);
    expect(css).not.toMatch(/wall-cap|wall-joint|wall-flower|background: var\(--color-cream\)/);
    expect(readFileSync("src/features/report/MonthlyCard.tsx", "utf8")).not.toMatch(/SkyAlley/);
  });

  it("AC-3 후미는 오늘 요일 열 위에 있고 그 요일만 굵다", async () => {
    renderReport(createMemoryRepository(seed()));
    const root = await month();
    const wall = blocks(root).parentElement!;
    expect(wall.style.getPropertyValue("--col")).toBe("4");
    expect(within(wall).getByText("목").className).toContain("weekdayToday");
    expect(within(wall).getByText("수").className).toBe("");
  });

  it("AC-4 머리와 두 다리는 오늘 요일 열 가운데에 함께 서고, 다리와 꼬리는 0.7배이며 꼬리를 돌려도 다리는 그 자리다", async () => {
    renderReport(createMemoryRepository(seed()));
    const wall = blocks(await month()).parentElement!;
    const svg = (cls: string) => [...wall.querySelectorAll("svg")].find((el) => el.getAttribute("class")?.includes(cls))!;
    expect(svg("peekBack").getAttribute("viewBox")).toBe("171.5 0 92 72");
    // 다리 그림은 아래 담장 선 아래끝(y 311.7)부터 꼬리 끝까지 128×36
    expect(svg("legs").getAttribute("viewBox")).toBe("171.5 311.7 128 36");
    expect(wall.getAttribute("data-tail")).toBe("left");
    // 머리 상자는 0.735배(67.6×52.9)로 가운데(33.8)가 열 가운데, 다리 상자는 0.7배(89.6×25.2)이고 두 다리 가운데(46.5×0.7)가 열 가운데, 뒤집기 기준도 같다
    const wallCss = readFileSync("src/features/report/WallCalendar.module.css", "utf8");
    expect(wallCss).toMatch(/left: calc\(var\(--col-center\) - 33\.8px\);\s+width: 67\.6px;\s+height: 52\.9px;/);
    expect(67.6 / 52.9).toBeCloseTo(92 / 72, 2);
    const css = readFileSync("src/features/report/WallLegs.module.css", "utf8");
    expect(css).toMatch(/left: calc\(var\(--col-center\) - 32\.55px\);/);
    expect(css).toMatch(/width: 89\.6px;\s+height: 25\.2px;/);
    expect(css).toMatch(/transform-origin: 32\.55px 50%;/);
    expect(89.6 / 25.2).toBeCloseTo(128 / 36);
  });

  it("AC-4 요약은 맡긴 편지 한 줄뿐이고, AC-2 범례는 그달 나온 기분과 그 기분의 날 수를 보인다", async () => {
    renderReport(createMemoryRepository(seed([on(3, 4), on(5, 1), on(24, 5), on(25, 4), { ...on(6, 2), isSample: true }])));
    const root = await month();
    expect(within(root).getByText("편지 4통을 맡겼어요.")).toBeTruthy();
    const legend = within(root).getByRole("list", { name: "11월에 나온 기분" });
    // 예시 날은 세지 않는다
    // 끝에는 쉼 우표로 보이는 날의 수가 온다. 예시 우표를 겹친 날은 쉼으로 세지 않는다(쉼 우표가 아니라 예시 우표로 보이므로)
    expect(within(legend).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["힘들어 1", "좋아 2", "최고야 1", "쉼 18"]);
    // 길이는 아래 지나온 길만 말한다. 달력 부분에는 연속, 늘어난 길이, cm가 없다
    const calendarPart = root.textContent!.replace(within(root).getByRole("region", { name: "지나온 길" }).textContent!, "");
    expect(calendarPart).not.toMatch(/연속|늘어난|\d+cm/);
  });
});

describe("AC-5 고른 날 보기", () => {
  it("AC-5 오늘이 비었으면 가장 최근 기록한 날이 골라져 그날 쪽지가 보이고, 그날 기록 보기는 그날 시트를 연다", async () => {
    renderReport(createMemoryRepository(seed()));
    const root = await month();
    const day24 = within(root).getByRole("button", { name: "11월 24일 화요일, 최고야" });
    expect(day24.getAttribute("aria-pressed")).toBe("true");
    expect(within(root).getByText("NOTE 11.24")).toBeTruthy();
    fireEvent.click(within(root).getByRole("button", { name: "그날 기록 보기" }));
    expect(await screen.findByRole("dialog", { name: "11월 24일 화요일" })).toBeTruthy();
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

  it.each(["soba", "pote", "yuzu"] as const)("짝꿍 AC-1 짝꿍으로 %s를 골라도 월간 제목과 담장 위 얼굴, 몸과 꼬리는 후미다", async (companion) => {
    const profile = chooseCharacter(undefined, companion, clockAt(TODAY));
    renderReport(createMemoryRepository({ ...seed(), profiles: [profile] }));
    const root = await screen.findByRole("article", { name: "11월의 후미" });
    const peek = [...blocks(root).parentElement!.querySelectorAll('svg[viewBox="171.5 0 92 72"]')];
    // 후미는 목 없이 큰 머리를 담장 위에 얹는다(친구는 목을 그린다)
    expect(peek.flatMap((svg) => [...svg.querySelectorAll('path[d^="M203.5 40"]')])).toHaveLength(0);
    // 다리 없이 누운 몸이라 담장 아래에 다리가 없다
    expect(blocks(root).parentElement!.querySelectorAll("[data-leg]")).toHaveLength(0);
    // 꼬리도 줄무늬 없이 짧게 말린 후미 꼬리다
    const legs = blocks(root).parentElement!.querySelector('svg[viewBox="171.5 311.7 128 36"]')!;
    expect(legs.querySelector('path[d^="M226 311.7 C232 327"]')).not.toBeNull();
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

describe("AC-2 지난 달, 다음 달", () => {
  // 후미는 10월 20일에 왔다
  const october = () => ({ ...seed(), segments: [createSegment({ now: () => new Date(2026, 9, 20, 21), uuid: () => "60000000-0000-4000-8000-0000000000f0" }, { source: "gift" })] });

  // 끝 달에서도 두 버튼은 자리를 지키고 막히기만 한다
  const blocked = (root: HTMLElement, name: string) => within(root).getByRole("button", { name }).getAttribute("aria-disabled");

  it("AC-2 지난 달 버튼으로 지난달을 보고, 이번 달에서는 다음 달 버튼이 막히며, 후미가 온 달보다 앞으로는 가지 않는다", async () => {
    renderReport(createMemoryRepository(october()));
    const root = await month();
    expect(blocked(root, "다음 달 보기")).toBe("true");
    await userEvent.click(within(root).getByRole("button", { name: "다음 달 보기" }));
    expect(screen.getByRole("article", { name: "11월의 후미" })).toBe(root);
    expect(screen.queryByRole("article", { name: "12월의 후미" })).toBeNull();
    await userEvent.click(within(root).getByRole("button", { name: "지난달 보기" }));
    const oct = await screen.findByRole("article", { name: "10월의 후미" });
    expect(labels(oct, "10월 달력")).toHaveLength(31);
    expect(within(oct).getByText("아직 맡긴 편지가 없어요.")).toBeTruthy();
    expect(blocked(oct, "지난달 보기")).toBe("true");
    await userEvent.click(within(oct).getByRole("button", { name: "지난달 보기" }));
    expect(screen.getByRole("article", { name: "10월의 후미" })).toBeTruthy();
    await userEvent.click(within(oct).getByRole("button", { name: "다음 달 보기" }));
    expect(await month()).toBeTruthy();
  });

  it("AC-2 후미가 이번 달에 왔으면 지난 달 버튼도 막힌다", async () => {
    renderReport(createMemoryRepository(seed()));
    expect(blocked(await month(), "지난달 보기")).toBe("true");
  });
});

describe("월간 카드 공유", () => {
  it("AC-1 기록이 있는 달은 요약 줄의 카드로 공유가 시트를 열고, 닫으면 닫힌다", async () => {
    renderReport(createMemoryRepository(seed()));
    const user = userEvent.setup();
    await user.click(within(await month()).getByRole("button", { name: "카드로 공유" }));
    const sheet = await screen.findByRole("dialog", { name: "11월 카드로 공유" });
    expect((within(sheet).getByRole("radio", { name: "스토리 9:16" }) as HTMLInputElement).checked).toBe(true);
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-1 기록이 없는 달에는 카드로 공유가 막혀 시트를 열지 않는다", async () => {
    renderReport(createMemoryRepository({ entries: [], segments: [createSegment(at(3), { source: "gift" })] }));
    const share = within(await month()).getByRole("button", { name: "카드로 공유" });
    expect(share.getAttribute("aria-disabled")).toBe("true");
    expect(share.getAttribute("aria-haspopup")).toBeNull();
  });
});

describe("맡긴 편지가 없는 달", () => {
  // 2026-12-03 목요일. 후미는 10월 3일에 왔고 10월과 12월 1일에만 편지가 있다. 11월은 지난 빈 달이다
  const DEC = new Date(2026, 11, 3, 9);
  const day = (m: number, d: number, mood: Mood) => createEntry({ now: () => new Date(2026, m, d, 21), uuid: () => `61000000-0000-4000-8000-${String(++n).padStart(12, "0")}` }, { mood });
  const arrivedOct = { segments: [createSegment({ now: () => new Date(2026, 9, 3, 21), uuid: () => `62000000-0000-4000-8000-${String(++n).padStart(12, "0")}` }, { source: "gift" })] };
  function renderAt(repo: WebRepository) {
    renderWithIntl(
      <AppStoreProvider store={createAppStore(repo, clockAt(DEC))}>
        <MonthlyCard />
      </AppStoreProvider>,
    );
  }

  it("AC-3 AC-5 요약 문장은 그대로 있고 카드로 공유는 같은 자리에서 막히며, 범례 줄은 비고 쉬어 간 날을 세지 않는다", async () => {
    renderAt(createMemoryRepository({ entries: [day(9, 5, 4)], ...arrivedOct }));
    const root = await screen.findByRole("article", { name: "12월의 후미" });
    const summary = within(root).getByText("아직 맡긴 편지가 없어요.");
    const share = within(root).getByRole("button", { name: "카드로 공유" });
    // 요약 문장과 공유 버튼은 기록이 있는 달과 같은 줄에 나란히 있다
    expect(share.parentElement).toBe(summary.parentElement);
    expect(share.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(share);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(within(root).queryByRole("list", { name: "12월에 나온 기분" })).toBeNull();
    expect(root.querySelector('[data-mark="legend"]')).not.toBeNull();
    expect(root.textContent).not.toMatch(/쉬어 간 날|쉬는 날 \d/);
  });

  it("AC-4 지금 달이고 오늘 기록 전이면 빈 달 카드 아래 오늘 봉투 보내기가 오늘 화면으로 간다", async () => {
    renderAt(createMemoryRepository({ entries: [day(9, 5, 4)], ...arrivedOct }));
    const root = await screen.findByRole("article", { name: "12월의 후미" });
    expect(within(root).getByText("NOTE 12월")).toBeTruthy();
    expect(within(root).getByText("12월에도 봉투가 오면 잘 간직할게.")).toBeTruthy();
    expect(within(root).getByText("후미가")).toBeTruthy();
    expect(within(root).getByRole("link", { name: "오늘 봉투 보내기" }).getAttribute("href")).toBe("/ko/app");
  });

  it("AC-3 AC-4 예시 우표가 달력에 겹쳐도 빈 달이고, 쪽지를 꺼도 빈 달 카드가 보인다", async () => {
    const sample = { ...day(11, 1, 2), isSample: true };
    renderAt(createMemoryRepository({ entries: [day(9, 5, 4), sample], ...arrivedOct, profiles: [setNotesEnabled(undefined, false, clockAt(DEC))] }));
    const root = await screen.findByRole("article", { name: "12월의 후미" });
    expect(within(root).getByRole("button", { name: /^12월 1일 .*별로야$/ })).toBeTruthy();
    expect(within(root).getByText("아직 맡긴 편지가 없어요.")).toBeTruthy();
    expect(within(root).getByRole("button", { name: "카드로 공유" }).getAttribute("aria-disabled")).toBe("true");
    expect(within(root).getByText("12월에도 봉투가 오면 잘 간직할게.")).toBeTruthy();
  });

  it("AC-4 오늘 쉬기를 눌렀으면 빈 달 카드에 링크가 없다", async () => {
    renderAt(createMemoryRepository({ entries: [day(9, 5, 4)], ...arrivedOct, profiles: [restToday(undefined, "2026-12-03", clockAt(DEC))] }));
    const root = await screen.findByRole("article", { name: "12월의 후미" });
    expect(within(root).getByText("12월에도 봉투가 오면 잘 간직할게.")).toBeTruthy();
    expect(within(root).queryByRole("link", { name: "오늘 봉투 보내기" })).toBeNull();
  });

  it("AC-4 지난 빈 달은 링크 없이 쉬어 간 달의 말이고, 쉬는 날을 누르면 그날의 말로 바뀐다", async () => {
    renderAt(createMemoryRepository({ entries: [day(9, 5, 4), day(11, 1, 3)], ...arrivedOct }));
    const root = await screen.findByRole("article", { name: "12월의 후미" });
    fireEvent.click(within(root).getByRole("button", { name: "지난달 보기" }));
    const nov = await screen.findByRole("article", { name: "11월의 후미" });
    expect(within(nov).getByText("NOTE 11월")).toBeTruthy();
    expect(within(nov).getByText("11월은 쉬어 간 달이었어.")).toBeTruthy();
    expect(within(nov).queryByRole("link", { name: "오늘 봉투 보내기" })).toBeNull();
    expect(within(nov).getByRole("button", { name: "카드로 공유" }).getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(within(nov).getByRole("button", { name: /^11월 10일 .*쉬는 날$/ }));
    expect(within(nov).getByText("그날은 우체국도 쉬었어.")).toBeTruthy();
    expect(within(nov).queryByText("11월은 쉬어 간 달이었어.")).toBeNull();
  });
});

describe("달력 공유 카드에 넘기는 담장 그림", () => {
  it("AC-6 머리, 앞발, 꼬리를 카드가 고르는 이름(data-art)마다 SVG 하나씩, 화면 크기로 그린다", () => {
    const { container } = render(<WallCardArt character="fumi" />);
    for (const part of CARD_ART_PARTS) {
      const svgs = container.querySelectorAll(`[data-art="${part}"] > svg`);
      expect(svgs, part).toHaveLength(1);
      expect(Number(svgs[0]!.getAttribute("width")), part).toBeGreaterThan(0);
    }
    expect((container.firstElementChild as HTMLElement).style.getPropertyValue("--coat")).not.toBe("");
  });

  it("AC-2 머리, 앞발, 꼬리는 손 선으로 그리고, 필터가 그 SVG 안에 있어 카드로 옮겨도 남는다", () => {
    const { container } = render(<WallCardArt character="fumi" />);
    for (const part of CARD_ART_PARTS) {
      const svg = container.querySelector(`[data-art="${part}"] > svg`)!;
      const filter = svg.querySelector(":scope > defs > filter");
      expect(filter, part).not.toBeNull();
      expect(svg.querySelector(`[data-hand-line][filter="url(#${filter!.id})"]`), part).not.toBeNull();
      expect(Number(filter!.querySelector("feDisplacementMap")!.getAttribute("scale")), part).toBe(2.2);
      // 꼬리는 굵은 선이 그림 상자 밖으로 크게 나가, 필터 범위가 좁으면 선 바깥쪽이 잘린다
      if (part === "legs") expect([filter!.getAttribute("x"), filter!.getAttribute("width")], part).toEqual(["-50%", "200%"]);
    }
  });
});
