import { createEntry, createSegment, type Mood } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { fakeSync } from "@/test/fakeSync";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

const track = vi.hoisted(() => vi.fn());
vi.mock("@/platform/analytics", () => ({ analytics: { track } }));

const evening = new Date(2026, 10, 24, 21);
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const instaAndroid = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36 Instagram 300.0";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  track.mockClear();
});
const asBrowser = (userAgent: string) => {
  vi.stubGlobal("navigator", { ...navigator, userAgent, maxTouchPoints: 5 });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
};
/** 어제 한 번 기록한 저장소 */
const recordedYesterday = (mood: Mood = 4) => {
  const deps = clockAt(new Date(2026, 10, 23, 21));
  const first = createEntry(deps, { mood });
  return createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood })] });
};
/** 답장을 펴고 편지 시트를 닫는다(닫아야 오늘 화면에 기록 지키기 안내가 온다) */
async function openReply(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
  await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
}
async function send(mood: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  return user;
}

describe("쉬어 간 권유와 로그인한 사람의 안내", () => {
  it("AC-2 AC-7 힘든 날 쪽지를 펴면 건너뛴 권유를 까닭 종류만 한 번 남기고, 펴기 전에는 남기지 않는다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    renderToday(repo, evening, undefined, (s) => fakeSync(s, repo).sync);
    const user = await send("힘들어");
    await screen.findByRole("button", { name: /답장이 왔어요/ });
    expect(track).not.toHaveBeenCalledWith("login_prompt_skipped", expect.anything());
    await openReply(user);
    await vi.waitFor(() => expect(track).toHaveBeenCalledWith("login_prompt_skipped", { reason: "hard_mood" }));
    expect(track.mock.calls.filter(([name]) => name === "login_prompt_skipped")).toHaveLength(1);
  });

  it("AC-6 로그인한 사람에게는 둘째 기록한 날 홈 화면에 두면 바로 열린다는 안내가 온다", async () => {
    asBrowser(iphone);
    const repo = recordedYesterday();
    renderToday(repo, evening, undefined, (s) => {
      const { sync } = fakeSync(s, repo);
      sync.setState({ status: "synced", signedIn: true, email: "a@example.com" });
      return sync;
    });
    const user = await send("좋아");
    await openReply(user);
    expect(await screen.findByText("홈 화면에 두면 바로 열려요")).toBeTruthy();
    expect(screen.queryByText("홈 화면에 두면 기록이 더 안전해요")).toBeNull();
  });

  it("AC-3 AC-5 막혀 돌아온 Android 앱 안 브라우저라도 쉬는 날에는 Chrome 안내가 오지 않는다", async () => {
    asBrowser(instaAndroid);
    const repo = recordedYesterday();
    renderToday(repo, evening, undefined, (s) => fakeSync(s, repo, null, { loginFailed: true }).sync);
    expect(await screen.findByText(/여기서는 열리지 않아요/)).toBeTruthy();
    await send("별로야");
    await vi.waitFor(() => expect(screen.queryByText(/여기서는 열리지 않아요/)).toBeNull());
  });
});
