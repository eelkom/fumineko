import { createEntry, createSegment, noteFor, setNotesEnabled, type DomainDeps, type Mood } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository, type WebRepository } from "@/platform/storage";
import { clockAt } from "@/features/today/testUtils";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { ReportScreen } from "./ReportScreen";

afterEach(cleanup);

let n = 0;
const on = (d: number, mood: Mood, extra: { isSample?: boolean } = {}) => {
  const deps: DomainDeps = { now: () => new Date(2026, 10, d, 21), random: () => 0.9, uuid: () => `40000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
  return { ...createEntry(deps, { mood }), ...extra };
};
// 2026-11-26 목요일. 이번 주는 11월 23일 월요일부터
const TODAY = new Date(2026, 10, 26, 9);

function renderReport(repo: WebRepository) {
  renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(TODAY))}>
      <ReportScreen />
    </AppStoreProvider>,
  );
}

const card = () => screen.findByRole("article", { name: "이번 주 돌아보기" });

describe("AC-2 주간 카드", () => {
  const entries = [on(20, 1), on(23, 4), on(24, 5), on(26, 2), on(25, 3, { isSample: true })];

  it("AC-2 요일 일곱 칸이 날짜와 상태를 읽히고, 예시만 있는 날은 쉬었던 날이다", async () => {
    renderReport(createMemoryRepository({ entries }));
    const [dayList] = within(within(await card()).getByRole("region", { name: "이번 주 기분" })).getAllByRole("list");
    const days = within(dayList!).getAllByRole("listitem");
    // 칸 이름은 화면 읽기용 글이다(요일 글자와 그림은 읽지 않는다)
    expect(days.map((li) => li.querySelector("span:last-child")?.textContent)).toEqual([
      "11월 23일 월요일, 좋아",
      "11월 24일 화요일, 최고야",
      "11월 25일 수요일, 쉬었던 날",
      "11월 26일 목요일, 별로야",
      "11월 27일 금요일, 앞으로 올 날",
      "11월 28일 토요일, 앞으로 올 날",
      "11월 29일 일요일, 앞으로 올 날",
    ]);
    expect(days[3]?.getAttribute("aria-current")).toBe("date");
  });

  it("AC-2 기분별 개수와 이번 주 숫자를 날 단위로 보인다", async () => {
    const seg = (d: number, extra = {}) => ({ ...createSegment({ now: () => new Date(2026, 10, d, 21), random: () => 0.9, uuid: () => `50000000-0000-4000-8000-${String(++n).padStart(12, "0")}` }, { source: "daily_entry" }), ...extra });
    const segments = [seg(23), seg(24), seg(25, { isSample: true }), seg(20)];
    renderReport(createMemoryRepository({ entries, segments }));
    const c = await card();
    expect(within(c).getByText("좋아 1")).toBeTruthy();
    expect(within(c).getByText("그럭저럭 0")).toBeTruthy();
    const terms = within(c).getAllByRole("term").map((t) => t.textContent);
    const values = within(c).getAllByRole("definition").map((d) => d.textContent);
    expect(terms).toEqual(["기록한 날", "받은 쪽지", "가장 긴 연속", "늘어난 길이"]);
    expect(values).toEqual(["3일", "3장", "2일", "+10cm"]);
  });

  it("AC-2 가장 최근 쪽지는 이번 주 가장 늦게 기록한 날의 쪽지다", async () => {
    renderReport(createMemoryRepository({ entries }));
    const noteId = noteFor(entries, "2026-11-26");
    expect(within(await card()).getByText(messages.ko.note.items[noteId!])).toBeTruthy();
  });

  it("AC-2 기록이 없는 주는 0을 그대로 보이고 쪽지 자리는 후미의 한 줄이다", async () => {
    renderReport(createMemoryRepository());
    const c = await card();
    expect(within(c).getByText("이번 주도 곁에 있을게.")).toBeTruthy();
    expect(within(c).getAllByRole("definition").map((d) => d.textContent).slice(0, 3)).toEqual(["0일", "0장", "0일"]);
  });
});

describe("AC-5 쪽지를 끄면", () => {
  it("AC-5 리포트에 쪽지 수와 쪽지 본문이 없다", async () => {
    const entries = [on(23, 4), on(26, 2)];
    renderReport(createMemoryRepository({ entries, profiles: [setNotesEnabled(undefined, false, clockAt(TODAY))] }));
    const c = await card();
    expect(within(c).queryByText("받은 쪽지")).toBeNull();
    expect(within(c).queryByText(messages.ko.note.items[noteFor(entries, "2026-11-26")!])).toBeNull();
    expect(within(c).queryByText("이번 주 쪽지")).toBeNull();
  });
});
