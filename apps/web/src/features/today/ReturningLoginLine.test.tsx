import { createEntry, createSegment } from "@fumineko/domain";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/test/clock";
import type { SyncViewState } from "@/store/syncController";
import { fakeSync } from "@/test/fakeSync";
import { renderToday } from "./testUtils";

const evening = new Date(2026, 11, 9, 21);
const LINE = "전에 쓰던 기록이 있어요";
afterEach(cleanup);

/** 손님으로 확인된 오늘 화면. signIn을 붙잡아 어느 화면에서 시작했는지 본다 */
function renderGuest(repo = createMemoryRepository(), state: Partial<SyncViewState> = {}) {
  const signIn = vi.fn(async () => {});
  renderToday(repo, evening, (s) => {
    const { sync } = fakeSync(s, repo);
    sync.setState({ signIn, ...state });
    return sync;
  });
  return signIn;
}

describe("전에 쓰던 기록 불러오기", () => {
  it("AC-1 보낸 봉투가 없는 손님에게는 봉투 칸 바로 아래에 보인다", async () => {
    renderGuest();
    const line = await screen.findByRole("button", { name: LINE });
    const mood = screen.getByRole("radio", { name: "좋아" });
    expect(mood.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("AC-2 누르면 이 자리(returning)에서 로그인을 시작한다", async () => {
    const signIn = renderGuest();
    await userEvent.click(await screen.findByRole("button", { name: LINE }));
    expect(signIn).toHaveBeenCalledWith(location.href, { screen: "returning", inApp: false });
  });

  it("AC-3 봉투를 보내면 사라진다", async () => {
    renderGuest();
    const user = userEvent.setup();
    await screen.findByRole("button", { name: LINE });
    await user.click(screen.getByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await vi.waitFor(() => expect(screen.queryByRole("button", { name: LINE })).toBeNull());
  });

  it("AC-3 전에 보낸 봉투가 있거나, 로그인했거나, 로그인했는지 모르면 보이지 않는다", async () => {
    const deps = clockAt(new Date(2026, 11, 8, 21));
    const first = createEntry(deps, { mood: 4 });
    const sent = () => createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })] });
    for (const [repo, state] of [
      [sent(), {}],
      [createMemoryRepository(), { status: "synced", signedIn: true }],
      [createMemoryRepository(), { authKnown: false }],
    ] as const) {
      renderGuest(repo, state);
      await screen.findByRole("radio", { name: "좋아" });
      expect(screen.queryByRole("button", { name: LINE })).toBeNull();
      cleanup();
    }
  });

  it("AC-3 로그인을 쓸 수 없으면 보이지 않는다", async () => {
    renderToday(createMemoryRepository(), evening);
    await screen.findByRole("radio", { name: "좋아" });
    expect(screen.queryByRole("button", { name: LINE })).toBeNull();
  });
});
