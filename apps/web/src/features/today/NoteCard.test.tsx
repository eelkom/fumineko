import { chooseCharacter, createEntry, createSegment, NOTE_POOLS, setNotesEnabled } from "@fumineko/domain";
import { LOCALES, messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt, renderToday } from "./testUtils";

afterEach(cleanup);
const evening = new Date(2026, 10, 24, 21);
const noteRegion = () => screen.queryByRole("region", { name: "오늘의 쪽지" });

async function record(mood: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "남기기" }));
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
    await user.click(screen.getByRole("button", { name: "남기기" }));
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

  it("AC-7 쪽지 문구는 고른 캐릭터 이름을 쓴다", async () => {
    renderToday(createMemoryRepository({ profiles: [chooseCharacter(undefined, "soba", clockAt(evening))] }), evening);
    await record("좋아");
    expect(await screen.findByRole("button", { name: /소바의 쪽지가 왔어요/ })).toBeTruthy();
  });
});

describe("쪽지 문구", () => {
  const ids = [...NOTE_POOLS.comfort, ...NOTE_POOLS.joy];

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

  it("AC-2 위로 쪽지에는 질문과 할 일을 주는 말이 없다", () => {
    for (const locale of LOCALES) for (const id of NOTE_POOLS.comfort) expect(messages[locale].note.items[id], `${locale} ${id}`).not.toMatch(/[?？]/);
  });
});
