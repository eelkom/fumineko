import "fake-indexeddb/auto";
import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseCharacter, createEntry, createSegment, softDelete, updateProfile } from "@fumineko/domain";
import { createMemoryRepository, openIndexedDbRepository, type WebRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

const opened: WebRepository[] = [];
afterEach(() => {
  cleanup();
  opened.splice(0).forEach((r) => r.close());
});
const evening = new Date(2026, 10, 24, 21);
const links = () => screen.getAllByRole("button", { name: /번째 마디/ }).length;

describe("오늘 기록", () => {
  it("AC-3 기분을 고르고 후미에게 보내기를 누르면 마디가 하나 늘고 새로고침해도 남는다", async () => {
    const user = userEvent.setup();
    const repo = await openIndexedDbRepository("today-ac3");
    opened.push(repo);
    renderToday(repo, evening);
    await screen.findByRole("radio", { name: "좋아" });
    expect(screen.queryByRole("button", { name: "후미에게 보내기" })).toBeNull();
    expect(screen.queryByRole("textbox", { name: "한 줄 기록" })).toBeNull();
    expect(links()).toBe(1);

    await user.click(screen.getByRole("radio", { name: "좋아" }));
    await user.type(screen.getByRole("textbox", { name: "한 줄 기록" }), "새 산책 코스");
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));

    expect(await screen.findByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeTruthy();
    expect(screen.getByText("새 산책 코스", { selector: "p" })).toBeTruthy();
    expect(links()).toBe(2);
    expect(screen.getByText("허리 10cm")).toBeTruthy();

    // 새로고침: 같은 DB를 새로 열어 처음부터 그린다
    cleanup();
    const reopened = await openIndexedDbRepository("today-ac3");
    opened.push(reopened);
    renderToday(reopened, evening);
    expect(await screen.findByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeTruthy();
    expect(links()).toBe(2);
  });

  it("오늘 기록을 고치면 기분과 한 줄이 바뀌고 마디는 늘지 않는다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    await user.click(await screen.findByRole("radio", { name: "별로야" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await user.click(await screen.findByRole("button", { name: "고치기" }));
    const sheet = await screen.findByRole("dialog", { name: "오늘 봉투 고치기" });
    expect(within(sheet).getByText("11월 24일")).toBeTruthy();
    expect((within(sheet).getByRole("radio", { name: "별로야" }) as HTMLInputElement).checked).toBe(true);
    await user.click(within(sheet).getByRole("radio", { name: "최고야" }));
    await user.type(within(sheet).getByRole("textbox", { name: "한 줄 기록" }), "해가 났다");
    await user.click(within(sheet).getByRole("button", { name: "고친 기록 저장" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(await screen.findByRole("heading", { name: "오늘 보낸 봉투 최고야" })).toBeTruthy();
    expect(links()).toBe(2);
  });

  it("AC-1 고치기는 날짜를 단 시트로 열리고, 고치지 않고 X로 닫으면 기록은 그대로이고 고치기 버튼으로 초점이 돌아온다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    await user.click(await screen.findByRole("radio", { name: "별로야" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    const edit = await screen.findByRole("button", { name: "고치기" });
    await user.click(edit);
    const sheet = await screen.findByRole("dialog", { name: "오늘 봉투 고치기" });
    await user.click(within(sheet).getByRole("radio", { name: "최고야" }));
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "오늘 보낸 봉투 별로야" })).toBeTruthy();
    expect(document.activeElement).toBe(edit);
  });

  it("저장하지 못하면 고른 기분과 한 줄을 그대로 두고 다시 누르게 한다", async () => {
    const user = userEvent.setup();
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    await user.click(await screen.findByRole("radio", { name: "그럭저럭" }));
    await user.type(screen.getByRole("textbox", { name: "한 줄 기록" }), "남겨야 할 말");
    repo.write = () => Promise.reject(new Error("quota"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByRole("textbox", { name: "한 줄 기록" }) as HTMLInputElement).value).toBe("남겨야 할 말");
    expect((screen.getByRole("radio", { name: "그럭저럭" }) as HTMLInputElement).checked).toBe(true);
    expect(links()).toBe(1);
  });

  it("AC-11 키보드만으로 기분을 고르고 기록한다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    const first = await screen.findByRole("radio", { name: "힘들어" });
    first.focus();
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");
    expect((screen.getByRole("radio", { name: "좋아" }) as HTMLInputElement).checked).toBe(true);
    // 한 줄 입력과 질문들을 지나 기록 버튼까지 Tab으로 간다
    const grow = screen.getByRole("button", { name: "후미에게 보내기" });
    for (let i = 0; i < 10 && document.activeElement !== grow; i++) await user.tab();
    expect(document.activeElement).toBe(grow);
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeTruthy();
  });

  it("처음 온 사람에게 기분부터 고르라는 안내를 보이고, 기분을 고르면 감춘다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    const moods = await screen.findByRole("group", { name: "오늘 기분은 어때요?" });
    expect(moods.getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("오늘 기분에 맞는 우표를 하나 붙여 보세요")).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: "좋아" }));
    expect(screen.queryByText("오늘 기분에 맞는 우표를 하나 붙여 보세요")).toBeNull();
  });

  it("어제까지 기록이 있으면 첫 안내가 없다", async () => {
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const entry = createEntry(deps, { mood: 3 });
    renderToday(createMemoryRepository({ entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 3 })] }), evening);
    await screen.findByRole("radio", { name: "좋아" });
    expect(screen.queryByText("오늘 기분에 맞는 우표를 하나 붙여 보세요")).toBeNull();
  });

  it("기분을 고르면 질문이 보이고, 질문을 누르면 입력칸 값은 그대로 두고 안내 문구만 그 질문이 된다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    expect(screen.queryByRole("group", { name: "한 줄 질문" })).toBeNull();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    const prompts = screen.getByRole("group", { name: "한 줄 질문" });
    const chips = within(prompts).getAllByRole("button").filter((b) => b.textContent !== "↻");
    expect(chips.map((b) => b.textContent)[0]).toBe("한 단어만");
    expect(chips).toHaveLength(4);
    const note = screen.getByRole("textbox", { name: "한 줄 기록" }) as HTMLInputElement;
    expect(note.placeholder).toBe("봉투에 한 줄 적어도 돼요");
    const first = chips[1]!;
    await user.click(first);
    expect(note.value).toBe("");
    expect(note.placeholder).toBe(`${first.textContent}…`);
    expect(document.activeElement).toBe(note);
    await user.keyboard("공원 산책");
    await user.click(chips[0]!);
    expect(note.value).toBe("공원 산책");
    await user.click(within(prompts).getByRole("button", { name: "다른 질문 보기" }));
    expect(within(prompts).queryByRole("button", { name: first.textContent! })).toBeNull();
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    expect(await screen.findByText("공원 산책", { selector: "p" })).toBeTruthy();
  });

  it("기분을 바꾸거나 다른 질문 보기를 누르면 질문 안내가 처음 안내로 돌아간다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    const note = screen.getByRole("textbox", { name: "한 줄 기록" }) as HTMLInputElement;
    const chips = () => within(screen.getByRole("group", { name: "한 줄 질문" })).getAllByRole("button");
    await user.click(chips()[1]!);
    expect(note.placeholder).not.toBe("봉투에 한 줄 적어도 돼요");
    await user.click(screen.getByRole("radio", { name: "힘들어" }));
    expect(note.placeholder).toBe("봉투에 한 줄 적어도 돼요");
    await user.click(screen.getByRole("radio", { name: "좋아" }));
    await user.click(chips()[1]!);
    await user.click(screen.getByRole("button", { name: "다른 질문 보기" }));
    expect(note.placeholder).toBe("봉투에 한 줄 적어도 돼요");
  });

  it("질문만 누르고 보내면 질문 글이 한 줄로 저장되지 않고 우표만 보낸 날이 된다", async () => {
    const user = userEvent.setup();
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    const prompts = screen.getByRole("group", { name: "한 줄 질문" });
    await user.click(within(prompts).getByRole("button", { name: "한 단어만" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    expect(await screen.findByText("우표만 붙여 보냈어요", { selector: "p" })).toBeTruthy();
    const [saved] = await repo.entries.getAll();
    expect(saved?.note).toBeUndefined();
  });

  it("AC-1 봉투 문구: 안내, 작은 글, 버튼, 보낸 뒤 제목, 고치기 제목", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    expect(await screen.findByText("오늘 기분에 맞는 우표를 하나 붙여 보세요")).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: "그럭저럭" }));
    expect(screen.getByText("우표만 붙여도 닿아요")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    expect(await screen.findByRole("heading", { name: "오늘 보낸 봉투 그럭저럭" })).toBeTruthy();
    expect(screen.getByText("우표만 붙여 보냈어요", { selector: "p" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "고치기" }));
    expect(await screen.findByRole("heading", { name: "오늘 봉투 고치기" })).toBeTruthy();
  });

  it("AC-1 보내기 버튼은 정해진 이름 후미를 쓰고, 짝꿍을 골랐어도 후미에게 보낸다", async () => {
    const user = userEvent.setup();
    const deps = clockAt(evening);
    const profile = updateProfile(chooseCharacter(undefined, "pote", deps), { names: { fumi: "나비" } }, deps);
    renderToday(createMemoryRepository({ profiles: [profile] }), evening);
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    expect(screen.getByRole("button", { name: "후미에게 보내기" })).toBeTruthy();
  });

  it("AC-5 낮은 기분에는 부담 없는 질문 셋만 보이고 바꿔 보기가 없다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    await user.click(await screen.findByRole("radio", { name: "힘들어" }));
    const prompts = screen.getByRole("group", { name: "한 줄 질문" });
    expect(within(prompts).getAllByRole("button").map((b) => b.textContent)).toEqual(["한 단어만", "오늘 날씨", "지금 몸 상태"]);
    expect(screen.getByRole("group", { name: "오늘 기분은 어때요?" })).toBeTruthy();
    expect(screen.getByText("힘들어", { selector: "h2 span" })).toBeTruthy();
  });

  it("다른 탭이 먼저 기록했으면 그 기록이 완료 카드로 보이고 이 탭은 마디를 늘리지 않는다", async () => {
    const user = userEvent.setup();
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    // 이 탭이 다시 읽기 전에 다른 탭이 오늘 기록을 남겼다
    const other = clockAt(evening);
    const entry = createEntry(other, { mood: 2, note: "다른 탭" });
    await repo.write({ entries: [entry], segments: [createSegment(other, { source: "daily_entry", refId: entry.id, mood: 2 })] });
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    expect(await screen.findByRole("heading", { name: "오늘 보낸 봉투 별로야" })).toBeTruthy();
    expect((await repo.entries.getAll()).length).toBe(1);
  });

  it("고칠 기록을 찾지 못하면 고르던 값을 그대로 두고 알린다", async () => {
    const user = userEvent.setup();
    const store = renderToday(createMemoryRepository(), evening);
    await user.click(await screen.findByRole("radio", { name: "별로야" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await user.click(await screen.findByRole("button", { name: "고치기" }));
    const sheet = await screen.findByRole("dialog", { name: "오늘 봉투 고치기" });
    store.setState({ editEntry: async () => ({ ok: false, reason: "not_found" }) });
    await user.click(within(sheet).getByRole("radio", { name: "최고야" }));
    await user.click(within(sheet).getByRole("button", { name: "고친 기록 저장" }));
    expect(await within(sheet).findByRole("alert")).toBeTruthy();
    expect((within(sheet).getByRole("radio", { name: "최고야" }) as HTMLInputElement).checked).toBe(true);
  });

  it("고치는 중에 다른 탭이 그 기록을 지우면 시트와 입력이 남고, 저장하면 찾지 못했다고 알린다", async () => {
    const user = userEvent.setup();
    const repo = createMemoryRepository();
    const store = renderToday(repo, evening);
    await user.click(await screen.findByRole("radio", { name: "별로야" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await user.click(await screen.findByRole("button", { name: "고치기" }));
    const sheet = await screen.findByRole("dialog", { name: "오늘 봉투 고치기" });
    await user.click(within(sheet).getByRole("radio", { name: "최고야" }));
    const [entry] = await repo.entries.getAll();
    await repo.write({ entries: [softDelete(entry!, new Date(2026, 10, 24, 22))] });
    await act(() => store.getState().reload());
    expect((within(sheet).getByRole("radio", { name: "최고야" }) as HTMLInputElement).checked).toBe(true);
    await user.click(within(sheet).getByRole("button", { name: "고친 기록 저장" }));
    expect(await within(sheet).findByRole("alert")).toBeTruthy();
  });
});

describe("오늘은 쉬기", () => {
  it("AC-1 오늘은 쉬기를 누르면 기분 칸 대신 같이 쉬자는 카드가 나오고 마디는 그대로다. AC-2 기록하기로 다시 고를 수 있다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    await screen.findByRole("radio", { name: "좋아" });
    const before = links();

    await user.click(screen.getByRole("button", { name: "오늘은 쉬기" }));
    const card = await screen.findByRole("region", { name: "오늘은 쉬기" });
    expect(within(card).getByText("같이 쉬자.")).toBeTruthy();
    expect(within(card).getByText("후미가")).toBeTruthy();
    expect(screen.queryByRole("radio", { name: "좋아" })).toBeNull();
    expect(links()).toBe(before);

    await user.click(screen.getByRole("button", { name: "기록하기" }));
    expect(await screen.findByRole("radio", { name: "좋아" })).toBeTruthy();
    // 사라진 "기록하기" 대신 첫 기분 칸에 초점이 간다
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "힘들어" }));
    await user.click(screen.getByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    expect(await screen.findByRole("heading", { name: "오늘 보낸 봉투 좋아" })).toBeTruthy();
    expect(links()).toBe(before + 1);
  });

  it("AC-1 기분을 고른 뒤에는 오늘은 쉬기가 보이지 않는다", async () => {
    const user = userEvent.setup();
    renderToday(createMemoryRepository(), evening);
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    expect(screen.queryByRole("button", { name: "오늘은 쉬기" })).toBeNull();
  });
});
