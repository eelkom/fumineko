import { createEntry, createSegment, chooseCharacter, type Mood } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

afterEach(cleanup);
const evening = new Date(2026, 10, 26, 21);
const stage = () => screen.getByRole("region", { name: "지금까지 자란 허리" });

/** 지난날 기록 n개(마디 n개). 저장소가 비어 있지 않으면 선물 마디가 없으므로 오늘 친구는 n + 1로 정해진다 */
function pastDays(n: number) {
  const entries = [];
  const segments = [];
  for (let i = 0; i < n; i++) {
    const deps = clockAt(new Date(2026, 9, 1 + i, 21));
    const entry = createEntry(deps, { mood: 3 as Mood });
    entries.push(entry);
    segments.push(createSegment(deps, { source: "daily_entry", refId: entry.id, mood: 3 }));
  }
  return { entries, segments };
}

async function recordToday() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: "좋아" }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  await screen.findByRole("button", { name: /답장이 왔어요|답장을 물어 왔어요/ });
  return user;
}

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
describe.skip("AC-2 친구 흔적", () => {
  it("AC-2 기록 전에는 흔적이 없고, 기록하면 마디 수가 고른 친구 하나가 남는다(소바는 무대 발자국)", async () => {
    // 전날까지 마디 2개 + 1 = 3 → 3 % 3 = 0 → 소바
    renderToday(createMemoryRepository(pastDays(2)), evening);
    await screen.findByRole("radio", { name: "좋아" });
    expect(stage().querySelector("[data-friend]")).toBeNull();
    await recordToday();
    expect(within(stage()).getByRole("img", { name: "소바의 발자국" })).toBeTruthy();
    expect(stage().querySelectorAll("[data-friend]")).toHaveLength(1);
  });

  it("AC-2 유즈는 무대 바닥 뒤로 귀 끝을 내민다", async () => {
    // 전날까지 4 + 1 = 5 → 5 % 3 = 2 → 유즈
    renderToday(createMemoryRepository(pastDays(4)), evening);
    await recordToday();
    expect(within(stage()).getByRole("img", { name: "바닥 뒤로 솟은 유즈의 귀 끝" })).toBeTruthy();
  });

  it("AC-2 포테는 펼친 쪽지 서명 옆에 오늘 날짜 소인을 찍고 무대에는 흔적이 없다", async () => {
    // 전날까지 3 + 1 = 4 → 4 % 3 = 1 → 포테
    renderToday(createMemoryRepository(pastDays(3)), evening);
    const user = await recordToday();
    expect(stage().querySelector("[data-friend]")).toBeNull();
    await user.click(screen.getByRole("button", { name: /답장이 왔어요/ }));
    await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
    const note = screen.getByRole("region", { name: "오늘의 쪽지" });
    const postmark = within(note).getByRole("img", { name: "포테가 찍은 소인 11월 26일" });
    expect(postmark.textContent).toBe("11.26");
  });

  it("AC-2 함께 지내는 친구는 자기 흔적을 남기지 않는다", async () => {
    // 소바와 지내면 친구는 포테, 유즈 둘. 선물 마디는 오늘 받아 전날까지 0개 + 1 = 1 → 1 % 2 = 1 → 유즈
    const deps = clockAt(evening);
    renderToday(createMemoryRepository({ profiles: [chooseCharacter(undefined, "soba", deps)] }), evening);
    await recordToday();
    expect(within(stage()).getByRole("img", { name: "바닥 뒤로 솟은 유즈의 귀 끝" })).toBeTruthy();
  });
});
