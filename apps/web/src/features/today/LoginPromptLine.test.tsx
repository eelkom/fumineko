import { createEntry, createSegment, markHomeScreenHintShown, markLoginPromptShown } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { fakeSync } from "@/test/fakeSync";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

const evening = new Date(2026, 10, 24, 21);
/** 앱 안 브라우저에서 처음 기록한 날은 옮기기 안내가 오므로, 그 전날 한 번 기록한 저장소 */
const recordedYesterday = () => {
  const deps = clockAt(new Date(2026, 10, 23, 21));
  const first = createEntry(deps, { mood: 4 });
  return createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })] });
};
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
// 1년 배달이 화면에 없어 첫 권유도 지금까지의 편지를 말한다
const loginLine = "로그인해 두면 폰을 바꿔도 지금까지의 편지가 그대로 남아요.";
const againLine = "로그인해 두면 폰을 바꿔도 지금까지의 편지가 그대로 남아요.";
const homeLine = "홈 화면에 두면 기록이 더 안전해요";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const asBrowser = (userAgent: string) => {
  vi.stubGlobal("navigator", { ...navigator, userAgent, maxTouchPoints: 5 });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
};

async function recordAndOpen(mood = "좋아") {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
  // 편지 시트를 닫아야 오늘 화면에 기록 지키기 안내가 온다
  await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
  return user;
}

describe("로그인 권유 한 줄", () => {
  it("AC-1 AC-8 처음 기록하고 쪽지를 펴면 로그인 권유가 저장 위치 줄 없이 오고 홈 화면 안내는 오지 않으며, 괜찮아요를 누르면 사라진다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    const store = renderToday(repo, evening, undefined, (s) => fakeSync(s, repo).sync);
    const user = await recordAndOpen();
    expect(await screen.findByText(loginLine)).toBeTruthy();
    expect(screen.queryByText(/이 브라우저에만/)).toBeNull();
    expect(screen.queryByText(homeLine)).toBeNull();
    await vi.waitFor(() => expect(store.getState().profiles[0]).toMatchObject({ loginPromptOn: "2026-11-24", loginPromptCount: 1 }));
    await user.click(screen.getByRole("button", { name: "괜찮아요" }));
    await vi.waitFor(() => expect(screen.queryByText(loginLine)).toBeNull());
  });

  it("AC-8 두 번째 권유는 지금까지의 편지를 말한다", async () => {
    asBrowser(iphone);
    const deps = clockAt(new Date(2026, 10, 10, 21));
    const first = createEntry(deps, { mood: 4 });
    const repo = createMemoryRepository({
      entries: [first],
      segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })],
      profiles: [markHomeScreenHintShown(markLoginPromptShown(undefined, "2026-11-10", deps), "2026-11-10", deps)],
    });
    renderToday(repo, evening, undefined, (s) => fakeSync(s, repo).sync);
    await recordAndOpen();
    expect(await screen.findByText(againLine)).toBeTruthy();
  });

  it("AC-2 처음 기록한 날이라도 힘들어를 고르면 권유가 오지 않는다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    const store = renderToday(repo, evening, undefined, (s) => fakeSync(s, repo).sync);
    await recordAndOpen("힘들어");
    expect(screen.queryByText(loginLine)).toBeNull();
    expect(store.getState().profiles[0]?.loginPromptCount).toBeUndefined();
  });

  it("AC-1 다음 기록한 날에는 권유 대신 홈 화면 안내가 온다", async () => {
    asBrowser(iphone);
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const first = createEntry(deps, { mood: 4 });
    const repo = createMemoryRepository({
      entries: [first],
      segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })],
      profiles: [markLoginPromptShown(undefined, "2026-11-23", deps)],
    });
    renderToday(repo, evening, undefined, (s) => fakeSync(s, repo).sync);
    await recordAndOpen();
    expect(await screen.findByText(homeLine)).toBeTruthy();
    expect(screen.queryByText(loginLine)).toBeNull();
  });

  it("AC-3 AC-4 보통 브라우저에서 Google로 로그인을 누르면 시트 없이 지금 화면으로 돌아오도록 Google로 보낸다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    let calls: ReturnType<typeof fakeSync>["calls"] | undefined;
    renderToday(repo, evening, undefined, (s) => {
      const made = fakeSync(s, repo);
      calls = made.calls;
      return made.sync;
    });
    const user = await recordAndOpen();
    await user.click(await screen.findByRole("button", { name: "Google로 로그인" }));
    await vi.waitFor(() => expect(calls?.signInWithGoogle).toEqual([location.href]));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-2 AC-3 앱 안 브라우저에서 누르면 바깥 브라우저를 권하는 시트가 열리고, 거절하고 여기서 로그인하면 Google로 보낸다", async () => {
    asBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Instagram 300.0");
    const repo = recordedYesterday();
    let calls: ReturnType<typeof fakeSync>["calls"] | undefined;
    renderToday(repo, evening, undefined, (s) => {
      const made = fakeSync(s, repo);
      calls = made.calls;
      return made.sync;
    });
    const user = await recordAndOpen();
    await user.click(await screen.findByRole("button", { name: "Google로 로그인" }));
    const sheet = await screen.findByRole("dialog", { name: "Safari나 Chrome에서 열어 볼까요?" });
    expect(sheet.textContent).toContain("주소 복사");
    expect(calls?.signInWithGoogle).toEqual([]);
    await user.click(screen.getByRole("button", { name: "여기서 로그인할게요" }));
    await vi.waitFor(() => expect(calls?.signInWithGoogle).toEqual([location.href]));
  });

  it("AC-2 LINE에서도 바로 옮기지 않고 시트를 열어 브라우저에서 열기 링크를 준다", async () => {
    asBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Line/14.0.0");
    const repo = recordedYesterday();
    renderToday(repo, evening, undefined, (s) => fakeSync(s, repo).sync);
    const user = await recordAndOpen();
    await user.click(await screen.findByRole("button", { name: "Google로 로그인" }));
    const sheet = await screen.findByRole("dialog", { name: "Safari나 Chrome에서 열어 볼까요?" });
    const link = within(sheet).getByRole("link", { name: "브라우저에서 열기" });
    expect(link.getAttribute("href")).toContain("openExternalBrowser=1");
    expect(within(sheet).getByRole("button", { name: "여기서 로그인할게요" })).toBeTruthy();
  });
});

describe("오늘 화면 저장 안내", () => {
  it("AC-1 로그인하지 않아도 오늘 화면에 상시 저장 안내 줄과 로그인 링크가 없다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    renderToday(repo, evening, undefined, (s) => fakeSync(s, repo).sync);
    await screen.findByRole("radio", { name: "좋아" });
    expect(screen.queryByText(/이 브라우저에만 저장돼요/)).toBeNull();
    expect(screen.queryByRole("button", { name: "로그인해서 지키기" })).toBeNull();
  });
});
