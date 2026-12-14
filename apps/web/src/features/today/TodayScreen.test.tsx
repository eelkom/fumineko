import { createEntry, createSegment, setNotesEnabled } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

afterEach(cleanup);

describe("오늘 화면 위쪽", () => {
  it("AC-4 날짜, 최근 7일, 무대의 길이 캡션을 보이고 연속 일수와 남은 길이는 없다", async () => {
    renderToday(createMemoryRepository(), new Date(2026, 10, 24, 9));
    expect(await screen.findByRole("heading", { name: "11월 24일 화요일" })).toBeTruthy();
    const week = screen.getByRole("list", { name: "최근 7일" });
    expect(within(week).getAllByRole("listitem")).toHaveLength(7);
    expect(within(screen.getByRole("region", { name: "지금까지 자란 허리" })).getByText("허리 5cm")).toBeTruthy();
    expect(screen.queryByText(/연속|오늘부터 시작|남았어요/)).toBeNull();
    // 봉투를 보낸 날이 없으면 띠 아래 한 줄은 숨는다(빠진 날을 세지 않는다)
    expect(screen.queryByText(/7일 중/)).toBeNull();
  });

  it("AC-1 머리는 FUMINEKO와 손글씨 후미냥이고 서비스 이름이 한 번 읽힌다", async () => {
    renderToday(createMemoryRepository(), new Date(2026, 10, 24, 9));
    const header = (await screen.findByRole("heading", { level: 1 })).closest("header")!;
    const brand = header.querySelector("p")!;
    expect(brand.textContent).toBe("FUMINEKO후미냥");
    expect(brand.querySelector('[aria-hidden="true"]')!.textContent).toBe("FUMINEKO");
    expect(within(header).getByText("후미냥").getAttribute("aria-hidden")).toBeNull();
  });

  it("AC-6 머리 오른쪽 위에 지금 언어 표시가 있는 언어 버튼이 있다", async () => {
    renderToday(createMemoryRepository(), new Date(2026, 10, 24, 9));
    const button = await screen.findByRole("button", { name: "언어 바꾸기, 지금 KO" });
    expect(button.textContent).toBe("KO");
    expect(button.getAttribute("aria-haspopup")).toBe("dialog");
  });

  it("AC-4 최근 7일에서 후미가 온 뒤 기록하지 않은 지난 날은 쉬는 날로 읽힌다", async () => {
    const deps = clockAt(new Date(2026, 10, 21, 21));
    const entry = createEntry(deps, { mood: 3 });
    renderToday(createMemoryRepository({ entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 3 })] }), new Date(2026, 10, 24, 9));
    const week = await screen.findByRole("list", { name: "최근 7일" });
    expect(within(week).getByText("11월 21일 (토), 그럭저럭")).toBeTruthy();
    expect(within(week).getByText("11월 22일 (일), 쉬는 날")).toBeTruthy();
    expect(within(week).queryByText("11월 20일 (금), 쉬는 날")).toBeNull();
    expect(within(week).getByText("11월 24일 (화)")).toBeTruthy();
    // 어제(23일)가 쉼 우표라 띠 아래 한 줄은 보낸 날 수 대신 어제 이야기를 한다
    expect(screen.getByText("어제는 쉼 우표를 붙여 뒀어요")).toBeTruthy();
    expect(screen.queryByText(/7일 중/)).toBeNull();
  });

  it("AC-6 어제 봉투를 보냈으면 띠 아래 한 줄은 7일 중 보낸 날 수다", async () => {
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const entry = createEntry(deps, { mood: 4 });
    renderToday(createMemoryRepository({ entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 4 })] }), new Date(2026, 10, 24, 9));
    expect(await screen.findByText("7일 중 1일, 후미에게 봉투를 보냈어요")).toBeTruthy();
    expect(screen.queryByText("어제는 쉼 우표를 붙여 뒀어요")).toBeNull();
  });

  it("마디를 고르면 그날의 기분과 한 줄을 보인다", async () => {
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const entry = createEntry(deps, { mood: 2, note: "비가 왔다" });
    const segment = createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 2 });
    renderToday(createMemoryRepository({ entries: [entry], segments: [segment] }), new Date(2026, 10, 24, 9));
    await userEvent.click(await screen.findByRole("button", { name: "1번째 마디, 전체 1개" }));
    expect(screen.getByText("비가 왔다").closest("p")?.textContent).toContain("별로야");
  });
});

describe("최근 7일에서 그날로 가기", () => {
  it("AC-5 기록한 날을 누르면 그날 시트가 열리고 무대는 그날 마디를 고르며, 기록 없는 날은 누를 수 없다", async () => {
    const mon = clockAt(new Date(2026, 10, 23, 21));
    const sun = clockAt(new Date(2026, 10, 22, 21));
    const e1 = createEntry(sun, { mood: 5, note: "일요일 산책" });
    const e2 = createEntry(mon, { mood: 2, note: "월요일 비" });
    renderToday(
      createMemoryRepository({
        entries: [e1, e2],
        segments: [createSegment(sun, { source: "daily_entry", refId: e1.id, mood: 5 }), createSegment(mon, { source: "daily_entry", refId: e2.id, mood: 2 })],
      }),
      new Date(2026, 10, 24, 9),
    );
    const week = await screen.findByRole("list", { name: "최근 7일" });
    expect(within(week).getAllByRole("button")).toHaveLength(2);
    await userEvent.click(within(week).getByRole("button", { name: /11월 22일.*최고야/ }));
    const sheet = await screen.findByRole("dialog", { name: "11월 22일 일요일" });
    expect(within(sheet).getByText("일요일 산책").closest("p")?.textContent).toContain("최고야");
    expect(within(sheet).getByText("그저께")).toBeTruthy();
    // 무대 아래 그날 한 줄은 시트가 대신하고, 무대는 그날 마디를 고른다
    expect(screen.getByRole("button", { pressed: true, name: /번째 마디/ })).toBeTruthy();
    expect(screen.getAllByText("일요일 산책")).toHaveLength(1);
  });

  it("AC-5 그날 시트는 전날과 다음 날로 하루씩 넘기고, 첫 기록 날과 오늘에서 막히며, 닫으면 무대가 오늘 자리로 돌아온다", async () => {
    const sun = clockAt(new Date(2026, 10, 22, 21));
    const e1 = createEntry(sun, { mood: 5, note: "일요일 산책" });
    renderToday(createMemoryRepository({ entries: [e1], segments: [createSegment(sun, { source: "daily_entry", refId: e1.id, mood: 5 })] }), new Date(2026, 10, 24, 9));
    await userEvent.click(within(await screen.findByRole("list", { name: "최근 7일" })).getByRole("button", { name: /11월 22일/ }));
    const sheet = await screen.findByRole("dialog");
    const prev = within(sheet).getByRole("button", { name: /전날/ });
    const next = within(sheet).getByRole("button", { name: /다음 날/ });
    expect(prev.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(prev);
    expect(within(sheet).getByRole("heading", { name: "11월 22일 일요일" })).toBeTruthy();
    await userEvent.click(next);
    expect(within(sheet).getByRole("heading", { name: "11월 23일 월요일" })).toBeTruthy();
    expect(within(sheet).getByText("그날은 우체국도 쉬었어.")).toBeTruthy();
    await userEvent.click(next);
    expect(within(sheet).getByRole("heading", { name: "11월 24일 화요일" })).toBeTruthy();
    expect(within(sheet).getByText("오늘은 아직 봉투를 보내지 않았어요.")).toBeTruthy();
    expect(next.getAttribute("aria-disabled")).toBe("true");
    await userEvent.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { pressed: true, name: /번째 마디/ })).toBeNull();
  });

  it("AC-5 오늘 기록한 날을 열어도 오늘 답장은 시트에 미리 보이지 않는다(오늘 화면의 접힌 쪽지로 처음 편다)", async () => {
    const now = new Date(2026, 10, 24, 21);
    const today = clockAt(now);
    const entry = createEntry(today, { mood: 4, note: "오늘 한 줄" });
    renderToday(createMemoryRepository({ entries: [entry], segments: [createSegment(today, { source: "daily_entry", refId: entry.id, mood: 4 })] }), now);
    await userEvent.click(within(await screen.findByRole("list", { name: "최근 7일" })).getByRole("button", { name: /11월 24일/ }));
    const sheet = await screen.findByRole("dialog", { name: "11월 24일 화요일" });
    expect(within(sheet).getByText("오늘 한 줄")).toBeTruthy();
    expect(within(sheet).queryByText("NOTE 11.24")).toBeNull();
  });

  it("AC-5 그날 받은 답장을 보이고, 쪽지를 껐으면 답장 칸이 없다", async () => {
    const sun = clockAt(new Date(2026, 10, 22, 21));
    const e1 = createEntry(sun, { mood: 4 });
    const seed = { entries: [e1], segments: [createSegment(sun, { source: "daily_entry", refId: e1.id, mood: 4 })] };
    renderToday(createMemoryRepository(seed), new Date(2026, 10, 24, 9));
    await userEvent.click(within(await screen.findByRole("list", { name: "최근 7일" })).getByRole("button", { name: /11월 22일/ }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("NOTE 11.22")).toBeTruthy();
    expect(within(sheet).getByText("우표만 붙여 보냈어요")).toBeTruthy();
    cleanup();
    renderToday(createMemoryRepository({ ...seed, profiles: [setNotesEnabled(undefined, false, sun)] }), new Date(2026, 10, 24, 9));
    await userEvent.click(within(await screen.findByRole("list", { name: "최근 7일" })).getByRole("button", { name: /11월 22일/ }));
    expect(within(await screen.findByRole("dialog")).queryByText("NOTE 11.22")).toBeNull();
  });
});

describe("지난 오늘 회상", () => {
  const record = (d: Date, mood: 1 | 2 | 3 | 4 | 5, note?: string) => {
    const deps = clockAt(d);
    const entry = createEntry(deps, { mood, ...(note ? { note } : {}) });
    return { entry, segment: createSegment(deps, { source: "daily_entry", refId: entry.id, mood }) };
  };

  it("한 달 전 오늘의 한 줄을 보이고, 누르면 그날 마디로 간다. 3월 31일의 한 달 전은 2월 말일이다", async () => {
    const feb = record(new Date(2026, 1, 28, 21), 4, "2월의 끝");
    const week = record(new Date(2026, 2, 24, 21), 3);
    renderToday(createMemoryRepository({ entries: [feb.entry, week.entry], segments: [feb.segment, week.segment] }), new Date(2026, 2, 31, 9));
    const card = await screen.findByRole("button", { name: /한 달 전 오늘 좋아/ });
    expect(card.textContent).toContain("2월의 끝");
    await userEvent.click(card);
    // 회상을 누르면 그날 시트가 열리고, 오늘에서 얼마 전인지를 회상과 같은 말로 적는다
    const sheet = await screen.findByRole("dialog", { name: "2월 28일 토요일" });
    expect(within(sheet).getByText("한 달 전 오늘")).toBeTruthy();
    expect(within(sheet).getByText("2월의 끝").closest("p")?.textContent).toContain("좋아");
  });

  it("AC-4 오늘 기분을 고르면 회상 카드가 숨는다", async () => {
    const week = record(new Date(2026, 10, 17, 21), 3, "바람이 차가워졌다");
    renderToday(createMemoryRepository({ entries: [week.entry], segments: [week.segment] }), new Date(2026, 10, 24, 9));
    expect(await screen.findByRole("button", { name: /일주일 전 오늘/ })).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: "좋아" }));
    expect(screen.queryByRole("button", { name: /일주일 전 오늘/ })).toBeNull();
  });

  it("보여 줄 한 줄이 없으면 회상 카드가 없다", async () => {
    const week = record(new Date(2026, 10, 17, 21), 3);
    renderToday(createMemoryRepository({ entries: [week.entry], segments: [week.segment] }), new Date(2026, 10, 24, 9));
    await screen.findByRole("list", { name: "최근 7일" });
    expect(screen.queryByRole("button", { name: /전 오늘/ })).toBeNull();
  });
});

describe("후미가 사는 골목과 말풍선", () => {
  const stage = () => screen.getByRole("region", { name: "지금까지 자란 허리" });

  it("AC-1 무대 뒤에 골목이 그려지고 하늘은 기기 시각을 따른다", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 28, 21));
    try {
      renderToday(createMemoryRepository(), new Date(2026, 10, 28, 21));
      await screen.findByText("허리 5cm");
      await waitFor(() => expect(stage().querySelector("svg[data-sky]")?.getAttribute("data-sky")).toBe("night"));
    } finally {
      vi.useRealTimers();
    }
  });

  it("AC-3 처음 온 날은 보낸 봉투가 없어 말풍선이 후미를 소개하며 인사한다", async () => {
    renderToday(createMemoryRepository(), new Date(2026, 10, 28, 9));
    expect(await within(await screen.findByRole("region", { name: "지금까지 자란 허리" })).findByText(/와 줘서 반가워, 나는 후미야\.\s*기분 우표를 보내 주면, 꼭 답장할게\./)).toBeTruthy();
  });

  it("AC-4 봉투를 보내기 전과 뒤에 다른 한 줄을 한다", async () => {
    const deps = clockAt(new Date(2026, 10, 27, 21));
    const yesterday = createEntry(deps, { mood: 3 });
    const repo = createMemoryRepository({ entries: [yesterday], segments: [createSegment(deps, { source: "daily_entry", refId: yesterday.id, mood: 3 })] });
    renderToday(repo, new Date(2026, 10, 28, 9));
    expect(await within(await screen.findByRole("region", { name: "지금까지 자란 허리" })).findByText("천천히 해. 여기 있을게.")).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: "좋아" }));
    await userEvent.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    expect(await within(stage()).findByText("봉투 잘 받았어.")).toBeTruthy();
  });

  it("AC-5 오늘 마디를 골라도 무대 아래에 같은 기록을 한 번 더 보이지 않고, 지난 마디는 보인다", async () => {
    const before = clockAt(new Date(2026, 10, 27, 21));
    const old = createEntry(before, { mood: 2, note: "비가 왔다" });
    const now = clockAt(new Date(2026, 10, 28, 8));
    const today = createEntry(now, { mood: 4, note: "붕어빵 샀다" });
    renderToday(
      createMemoryRepository({
        entries: [old, today],
        segments: [createSegment(before, { source: "daily_entry", refId: old.id, mood: 2 }), createSegment(now, { source: "daily_entry", refId: today.id, mood: 4 })],
      }),
      new Date(2026, 10, 28, 9),
    );
    await userEvent.click(await screen.findByRole("button", { name: "2번째 마디, 전체 2개" }));
    expect(within(stage()).queryByText("붕어빵 샀다")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "1번째 마디, 전체 2개" }));
    expect(within(stage()).getByText("비가 왔다")).toBeTruthy();
  });
});
