import { createEntry, createSegment, NEWS_CALM_IDS, NEWS_IDS, setNewsEnabled } from "@fumineko/domain";
import { LOCALES, messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt, renderToday } from "./testUtils";

afterEach(() => {
  cleanup();
  localStorage.clear();
});
const evening = new Date(2026, 10, 28, 21);
const stage = () => screen.findByRole("region", { name: "지금까지 자란 허리" });
const envelope = (root: HTMLElement) => within(root).queryByRole("button", { name: "우체통에 후미의 소식이 와 있어요" });
const newsTexts = (ids: readonly string[]) => ids.map((id) => messages.ko.news.items[id as keyof typeof messages.ko.news.items]);

describe("후미의 소식", () => {
  it("AC-1 봉투를 보내기 전에도, 보낸 뒤에도 우체통에 소식 봉투가 와 있다", async () => {
    renderToday(createMemoryRepository(), evening);
    expect(envelope(await stage())).toBeTruthy();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await screen.findByRole("button", { name: /답장이 왔어요/ });
    expect(envelope(await stage())).toBeTruthy();
  });

  it("AC-2 AC-3 누르면 말풍선이 그날 소식이 되고 봉투는 그날 다시 오지 않으며, 다음 날에는 한 통만 다시 와 있다", async () => {
    const repo = createMemoryRepository();
    renderToday(repo, evening);
    const root = await stage();
    await userEvent.setup().click(envelope(root)!);
    expect(envelope(root)).toBeNull();
    const bubble = root.querySelector("p[aria-live=polite]")!;
    expect(newsTexts(NEWS_IDS)).toContain(bubble.textContent);
    cleanup();
    renderToday(repo, evening);
    expect(envelope(await stage())).toBeNull();
    cleanup();
    renderToday(repo, new Date(2026, 10, 30, 21));
    const later = await stage();
    expect(within(later).getAllByRole("button", { name: "우체통에 후미의 소식이 와 있어요" })).toHaveLength(1);
  });

  it("AC-4 위기 신호가 보인 날에는 말풍선이 없고, 소식을 열면 곁에 있는 말만 보인다", async () => {
    const deps = clockAt(evening);
    const crisis = createEntry(deps, { mood: 1, note: "죽고 싶어" });
    renderToday(createMemoryRepository({ entries: [crisis], segments: [createSegment(deps, { source: "daily_entry", refId: crisis.id, mood: 1 })] }), evening);
    const root = await stage();
    expect(root.querySelector("p[aria-live=polite]")).toBeNull();
    await userEvent.setup().click(envelope(root)!);
    expect(newsTexts(NEWS_CALM_IDS)).toContain(root.querySelector("p[aria-live=polite]")!.textContent);
  });

  it("AC-5 설정에서 끄면 소식 봉투가 오지 않는다", async () => {
    renderToday(createMemoryRepository({ profiles: [setNewsEnabled(undefined, false, clockAt(evening))] }), evening);
    expect(envelope(await stage())).toBeNull();
  });
});

describe("소식 문구", () => {
  it.each(LOCALES)("AC-6 %s에 소식 풀과 곁에 있는 말이 모두 있고 남는 문구가 없다", (locale) => {
    expect(Object.keys(messages[locale].news.items).sort()).toEqual([...NEWS_IDS, ...NEWS_CALM_IDS].sort());
  });

  it.each(LOCALES)("AC-4 %s 소식에는 질문, 위로, 재촉이 없다", (locale) => {
    for (const text of Object.values(messages[locale].news.items)) {
      expect(text, text).not.toMatch(/[?？]/);
      expect(text, text).not.toMatch(/괜찮아|힘내|수고했|해 봐|해봐|you can do|cheer up|don't worry|がんばって|大丈夫|やってみ/i);
    }
  });
});
