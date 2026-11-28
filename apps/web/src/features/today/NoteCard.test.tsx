import { ALL_NOTE_IDS, chooseCharacter, createEntry, createSegment, markHomeScreenHintShown, markMoveOutHintShown, NOTE_POOLS, setNotesEnabled, type Profile } from "@fumineko/domain";
import { LOCALES, messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt, renderToday } from "./testUtils";

afterEach(cleanup);
const evening = new Date(2026, 10, 24, 21);
/** 앱 안 브라우저에서 처음 기록한 날은 옮기기 안내가 오므로, 그 전날 한 번 기록한 저장소 */
const recordedYesterday = (profiles: Profile[] = []) => {
  const deps = clockAt(new Date(2026, 10, 23, 21));
  const first = createEntry(deps, { mood: 4 });
  return createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })], profiles });
};
const noteRegion = () => screen.queryByRole("region", { name: "오늘의 쪽지" });

async function record(mood: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  return user;
}

describe("오늘의 쪽지", () => {
  it("AC-1 기록하기 전에는 쪽지가 없고, 기록하면 접힌 쪽지가 오고, 누르면 펴진다", async () => {
    renderToday(createMemoryRepository(), evening);
    await screen.findByRole("radio", { name: "좋아" });
    expect(noteRegion()).toBeNull();
    const user = await record("별로야");
    const folded = await screen.findByRole("button", { name: /후미의 쪽지가 왔어요/ });
    await user.click(folded);
    const region = noteRegion()!;
    expect(within(region).queryByRole("button", { name: /쪽지가 왔어요/ })).toBeNull();
    expect(within(region).getByText("후미", { selector: "p" })).toBeTruthy();
  });

  it("AC-7 펼친 쪽지 맨 아래에서 간직하면 간직했어요로 바뀌고, 다시 그려도 그대로이며, 다시 누르면 풀린다", async () => {
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    const user = await record("좋아");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    expect(within(noteRegion()!).getByRole("button", { name: "공유하기" })).toBeTruthy();
    await user.click(within(noteRegion()!).getByRole("button", { name: "간직하기" }));
    await within(noteRegion()!).findByRole("button", { name: "간직했어요" });
    expect((await repo.entries.getAll())[0]).toMatchObject({ noteKept: true });

    cleanup();
    renderToday(repo, evening);
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    await user.click(within(noteRegion()!).getByRole("button", { name: "간직했어요" }));
    await within(noteRegion()!).findByRole("button", { name: "간직하기" });
    expect((await repo.entries.getAll())[0]).not.toHaveProperty("noteKept");
  });

  it("AC-7 공유하기는 다시 누르면 접히고, 펼친 카드 패널과 이어져 있다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = await record("좋아");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    const share = within(noteRegion()!).getByRole("button", { name: "공유하기" });
    await user.click(share);
    expect(share.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(share.getAttribute("aria-controls")!)).toBeTruthy();
    await user.click(share);
    expect(share.getAttribute("aria-expanded")).toBe("false");
  });

  it("AC-5 힘들어를 고를 때만 1년 뒤 받기가 꺼진 채 보이고, 켜고 남기면 기록에 남는다", async () => {
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    expect(screen.queryByRole("switch", { name: "이 편지도 1년 뒤에 받을래요" })).toBeNull();
    await user.click(screen.getByRole("radio", { name: "힘들어" }));
    const toggle = screen.getByRole("switch", { name: "이 편지도 1년 뒤에 받을래요" });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    await user.click(toggle);
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await screen.findByRole("button", { name: "고치기" });
    expect((await repo.entries.getAll())[0]).toMatchObject({ mood: 1, yearLetter: true });
  });

  it("AC-6 이 탭에서 막 기록한 쪽지만 내려앉는 표시가 붙고, 편 뒤나 다시 그리면 붙지 않는다", async () => {
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    const user = await record("좋아");
    await screen.findByRole("button", { name: /쪽지가 왔어요/ });
    expect(noteRegion()!.hasAttribute("data-arrived")).toBe(true);
    cleanup();
    renderToday(repo, evening);
    await screen.findByRole("button", { name: /쪽지가 왔어요/ });
    expect(noteRegion()!.hasAttribute("data-arrived")).toBe(false);
    await user.click(screen.getByRole("button", { name: /쪽지가 왔어요/ }));
    expect(noteRegion()!.hasAttribute("data-arrived")).toBe(false);
  });

  it("AC-1 같은 날 기록을 고쳐도 쪽지는 한 장이다", async () => {
    const deps = clockAt(evening);
    const entry = createEntry(deps, { mood: 4 });
    renderToday(createMemoryRepository({ entries: [entry], segments: [createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 4 })] }), evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "고치기" }));
    await user.click(screen.getByRole("radio", { name: "힘들어" }));
    await user.click(screen.getByRole("button", { name: "고친 기록 저장" }));
    await screen.findByRole("button", { name: "고치기" });
    expect(screen.getAllByRole("region", { name: "오늘의 쪽지" })).toHaveLength(1);
  });

  it("AC-6 쪽지를 껐으면 기록해도 쪽지가 오지 않고, 작은 목표 한 줄은 남는다", async () => {
    renderToday(createMemoryRepository({ profiles: [setNotesEnabled(undefined, false, clockAt(evening))] }), evening);
    await record("좋아");
    expect(await screen.findByText("허리가 연필만큼 길어졌어요")).toBeTruthy();
    expect(noteRegion()).toBeNull();
  });

  it("AC-3 한 줄을 적어 보낸 날 펼친 답장은 봉투 겉에만 답하는 첫 문장으로 시작하고 한 줄을 옮기지 않는다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    await user.type(screen.getByRole("textbox", { name: "한 줄 기록" }), "새 산책 코스");
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    const region = noteRegion()!;
    const text = region.querySelector("p")!;
    expect(text.firstElementChild?.textContent).toBe("봉투가 도톰하네. 잘 접어 둘게.");
    expect(text.textContent).toMatch(/^봉투가 도톰하네\. 잘 접어 둘게\. 첫 편지 잘 받았어/);
    expect(region.textContent).not.toContain("새 산책 코스");
  });

  it("AC-3 우표만 보낸 날 펼친 답장은 우표만 와도 반갑다는 첫 문장으로 시작한다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = await record("별로야");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    const text = noteRegion()!.querySelector("p")!;
    expect(text.firstElementChild?.textContent).toBe("우표만 와도 반가워.");
  });

  it("AC-7 쪽지 문구는 고른 캐릭터 이름을 쓴다", async () => {
    renderToday(createMemoryRepository({ profiles: [chooseCharacter(undefined, "soba", clockAt(evening))] }), evening);
    await record("좋아");
    expect(await screen.findByRole("button", { name: /소바의 쪽지가 왔어요/ })).toBeTruthy();
  });
});

describe("첫날 첫 쪽지와 기록 지키기 안내", () => {
  const firstText = "첫 편지 잘 받았어. 1년 뒤 오늘, 너한테 다시 갖다줄게.";
  const homeLine = "홈 화면에 두면 기록이 더 안전해요";
  afterEach(() => vi.unstubAllGlobals());
  const asBrowser = (userAgent: string, standalone = false) => {
    vi.stubGlobal("navigator", { ...navigator, userAgent, maxTouchPoints: standalone || /iPhone|Android/.test(userAgent) ? 5 : 0 });
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: standalone && q.includes("standalone"), media: q, addEventListener() {}, removeEventListener() {} }));
  };
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

  it("AC-1 AC-3 AC-4 처음 기록한 날 쪽지는 약속 문구이고, 둘째 기록한 날 홈 화면 안내 한 줄이 오며 방법 보기는 이 기기 탭으로 시트를 열고 닫는다", async () => {
    asBrowser(iphone);
    renderToday(createMemoryRepository(), evening);
    let user = await record("그럭저럭");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    expect(within(noteRegion()!).getByText(firstText)).toBeTruthy();
    expect(screen.queryByText(homeLine)).toBeNull();

    cleanup();
    renderToday(recordedYesterday(), evening);
    expect(screen.queryByText(homeLine)).toBeNull();
    user = await record("그럭저럭");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    expect(screen.getByText(homeLine)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "방법 보기" }));
    const sheet = await screen.findByRole("dialog", { name: "홈 화면에 후미 두기" });
    expect(within(sheet).getByRole("tab", { name: "iPhone" }).getAttribute("aria-selected")).toBe("true");
    expect(within(sheet).getByRole("tabpanel").textContent).toContain("홈 화면에 추가");
    await user.click(within(sheet).getByRole("tab", { name: "Android" }));
    expect(within(sheet).getByRole("tabpanel").textContent).toContain("Chrome 오른쪽 위 메뉴");
    await user.click(within(sheet).getByRole("button", { name: "닫기" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-3 첫날 안내를 본 다음 날에는 보통 쪽지이고 안내가 없다", async () => {
    asBrowser(iphone);
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const first = createEntry(deps, { mood: 4 });
    const profiles = [markHomeScreenHintShown(undefined, "2026-11-23", deps)];
    renderToday(createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })], profiles }), evening);
    const user = await record("좋아");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    expect(within(noteRegion()!).queryByText(firstText)).toBeNull();
    expect(screen.queryByText(homeLine)).toBeNull();
  });

  it("AC-5 앱 안 브라우저면 시트가 앱 안 탭으로 열리고, 홈 화면에서 연 앱에는 안내가 없다", async () => {
    asBrowser(`${iphone} Instagram 300.0.0`);
    // 앱 안 브라우저는 옮기기 안내가 먼저 오므로 어제 본 것으로 둔다
    renderToday(recordedYesterday([markMoveOutHintShown(undefined, "2026-11-23", clockAt(new Date(2026, 10, 23, 21)))]), evening);
    let user = await record("좋아");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    await user.click(screen.getByRole("button", { name: "방법 보기" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByRole("tab", { name: "앱 안에서 열었어요" }).getAttribute("aria-selected")).toBe("true");

    cleanup();
    asBrowser(iphone, true);
    renderToday(createMemoryRepository(), evening);
    user = await record("좋아");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    expect(within(noteRegion()!).getByText(firstText)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "방법 보기" })).toBeNull();
  });

  it("AC-3 힘들어를 고른 날은 약속 쪽지가 아니고 기록 지키기 안내도 쉰다", async () => {
    asBrowser(iphone);
    renderToday(recordedYesterday(), evening);
    const user = await record("힘들어");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    expect(within(noteRegion()!).queryByText(firstText)).toBeNull();
    expect(screen.queryByText(homeLine)).toBeNull();
  });

  it("AC-5 데스크톱에는 홈 화면이 없어 안내하지 않는다", async () => {
    asBrowser("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36");
    renderToday(createMemoryRepository(), evening);
    const user = await record("좋아");
    await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
    expect(within(noteRegion()!).getByText(firstText)).toBeTruthy();
    expect(screen.queryByText(homeLine)).toBeNull();
  });
});

describe("쪽지 문구", () => {
  const ids = ALL_NOTE_IDS;

  it.each(LOCALES)("AC-1 %s에 쪽지 풀의 모든 쪽지 문구가 있고 남는 문구가 없다", (locale) => {
    expect(Object.keys(messages[locale].note.items).sort()).toEqual([...ids].sort());
  });

  // 이름과 소리가 같은 일반어. 일본어 そば(소바)는 "곁"이라는 뜻으로 쪽지에 쓰므로 이름으로 세지 않는다
  const COMMON_WORDS: Partial<Record<(typeof LOCALES)[number], RegExp>> = { ja: /そば(?=[にで])/g };

  it.each(LOCALES)("AC-7 %s 쪽지 문구에 캐릭터 이름을 박지 않는다", (locale) => {
    const names = Object.values(messages[locale].character);
    const common = COMMON_WORDS[locale];
    for (const raw of Object.values(messages[locale].note.items)) {
      const text = common ? raw.replace(common, "") : raw;
      for (const name of names) expect(text).not.toContain(name);
    }
    for (const key of ["folded", "sign"] as const) expect(messages[locale].note[key]).toContain("{name}");
  });

  it.each(LOCALES)("AC-3 %s 답장 첫 문장은 둘이고 한 줄을 넣는 자리가 없다", (locale) => {
    const { leadLine, leadStamp } = messages[locale].note;
    for (const lead of [leadLine, leadStamp]) expect(lead).not.toMatch(/[{}]/);
    expect(leadLine).not.toBe(leadStamp);
  });

  it("AC-2 위로 쪽지에는 질문과 할 일을 주는 말이 없다", () => {
    for (const locale of LOCALES) for (const id of NOTE_POOLS.comfort) expect(messages[locale].note.items[id], `${locale} ${id}`).not.toMatch(/[?？]/);
  });
});
