import { chooseCharacter, createEntry, createSegment, type Entry, type Mood, type Segment } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderMe } from "@/features/me/testUtils";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/test/clock";
import { renderToday } from "./testUtils";

// 후미 탭의 언어 메뉴가 지금 주소를 읽는다
vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));

afterEach(cleanup);
const evening = new Date(2026, 10, 26, 21);
const stage = () => screen.getByRole("region", { name: "지금까지 자란 허리" });

function recordOn(day: Date, mood: Mood, extra: { note?: string; yearLetter?: boolean } = {}): { entry: Entry; segment: Segment } {
  const deps = clockAt(day);
  const entry = createEntry(deps, { mood, ...extra });
  return { entry, segment: createSegment(deps, { source: "daily_entry", refId: entry.id, mood }) };
}

/**
 * 보류한 기능이 남긴 기록을 모두 가진 저장소: 짝꿍 포테, 1년 전 오늘 편지(1년 뒤 받기를 켠 힘들어 날),
 * 오늘 들를 친구가 정해질 만큼의 지난 기록
 */
function deferredRepo() {
  const records = [
    recordOn(new Date(2025, 10, 26, 21), 1, { note: "힘들었다", yearLetter: true }),
    recordOn(new Date(2026, 10, 23, 21), 3),
    recordOn(new Date(2026, 10, 24, 21), 3),
  ];
  return createMemoryRepository({
    entries: records.map((r) => r.entry),
    segments: records.map((r) => r.segment),
    profiles: [chooseCharacter(undefined, "pote", clockAt(evening))],
  });
}

describe("보류한 기능은 화면에서만 빠진다", () => {
  it("AC-1 오늘 화면과 엽서에 1년 배달 카드와 봉투, 짝꿍, 친구 흔적과 소인, 1년 뒤 받기, 예시 표시가 없다", async () => {
    renderToday(deferredRepo(), evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "힘들어" }));
    expect(screen.queryByRole("region", { name: "1년 전 편지" })).toBeNull();
    expect(screen.queryByRole("switch", { name: "이 편지도 1년 뒤에 받을래요" })).toBeNull();
    expect(stage().querySelector("[data-companion]")).toBeNull();
    await user.click(screen.getByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    // 짝꿍이 물어 오지 않고 후미의 답장으로 온다
    await user.click(await screen.findByRole("button", { name: /^후미의 답장이 왔어요/ }));
    await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
    expect(stage().querySelector("[data-friend]")).toBeNull();
    expect(screen.queryByRole("img", { name: /포테가 찍은 소인/ })).toBeNull();
    expect(screen.queryByText(/예시/)).toBeNull();
    expect(document.body.textContent).not.toContain("1년 뒤");
    // 엽서에는 후미만 그리고 짝꿍은 그리지 않는다
    await user.click(screen.getByRole("button", { name: "친구에게 건네기" }));
    await screen.findByRole("heading", { name: "친구에게 건네기" });
    await waitFor(() => expect(document.querySelector("[data-part=pet] svg")?.getAttribute("data-character")).toBe("fumi"));
    expect(document.querySelector("[data-part=companion]")).toBeNull();
  });

  it("AC-1 후미 탭에 짝꿍 고르기와 짝꿍 줄, 1년 배달 설정, 예시 다시 보기가 없다", async () => {
    renderMe(deferredRepo(), evening);
    await screen.findByRole("heading", { level: 1, name: "후미" });
    expect(screen.queryByRole("group", { name: "짝꿍" })).toBeNull();
    expect(screen.queryByRole("radio", { name: /소바|포테|유즈/ })).toBeNull();
    expect(screen.queryByText(/짝꿍/)).toBeNull();
    expect(screen.queryByRole("checkbox", { name: "1년 배달 받기" })).toBeNull();
    expect(screen.queryByRole("link", { name: "예시 다시 보기" })).toBeNull();
  });

  it("AC-2 1년 뒤 받기를 켠 기록을 고쳐도 그 선택과 짝꿍이 저장소에 그대로 있다", async () => {
    const repo = deferredRepo();
    const today = recordOn(evening, 1, { yearLetter: true });
    await repo.entries.put([today.entry]);
    await repo.segments.put([today.segment]);
    renderToday(repo, evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "고치기" }));
    await user.type(await screen.findByRole("textbox", { name: "한 줄 기록" }), "조금 나아졌다");
    await user.click(screen.getByRole("button", { name: "고친 기록 저장" }));
    await screen.findByRole("button", { name: "고치기" });
    const entries = await repo.entries.getAll();
    expect(entries.find((e) => e.id === today.entry.id)).toMatchObject({ mood: 1, note: "조금 나아졌다", yearLetter: true });
    expect(entries.filter((e) => e.yearLetter)).toHaveLength(2);
    expect((await repo.profiles.getAll())[0]?.character).toBe("pote");
  });
});
