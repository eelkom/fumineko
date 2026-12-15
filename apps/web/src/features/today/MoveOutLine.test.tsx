import { createEntry, createSegment, decodeHandoff, markLoginPromptShown } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { fakeSync } from "@/test/fakeSync";
import { noticeLinesSettled, renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

const track = vi.hoisted(() => vi.fn());
vi.mock("@/platform/analytics", () => ({ analytics: { track } }));

const evening = new Date(2026, 10, 24, 21);
const instaIphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0.0.0";
const instaAndroid = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36 Instagram 300.0";
const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const moveLine = "이 창에 남긴 편지는 이 창에만 있어요";
// 1년 배달이 화면에 없어 첫 권유도 지금까지의 편지를 말한다
const loginLine = "로그인해 두면 폰을 바꿔도 지금까지의 편지가 그대로 남아요.";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  track.mockClear();
});
const asBrowser = (userAgent: string) => {
  vi.stubGlobal("navigator", { ...navigator, userAgent, maxTouchPoints: 5 });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
};

async function recordAndOpen(note?: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: "좋아" }));
  if (note) await user.type(screen.getByRole("textbox", { name: "한 줄 기록" }), note);
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
  // 편지 시트를 닫아야 오늘 화면에 기록 지키기 안내가 온다
  await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
  return user;
}
const render = ({ loginFailed = false } = {}) => {
  const repo = createMemoryRepository();
  return renderToday(repo, evening, (s) => fakeSync(s, repo, null, { loginFailed }).sync);
};
/** iPhone 앱 안 브라우저는 첫날 로그인 권유가 오므로, 어제 처음 기록하고 권유를 본 저장소 */
const promptedYesterday = () => {
  const deps = clockAt(new Date(2026, 10, 23, 21));
  const first = createEntry(deps, { mood: 4 });
  const repo = createMemoryRepository({
    entries: [first],
    segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })],
    profiles: [markLoginPromptShown(undefined, "2026-11-23", deps)],
  });
  return renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
};
const carried = (href: string) => decodeHandoff(href.slice(href.indexOf("#h=") + 3).split("#Intent")[0]!);

describe("바깥 브라우저로 옮기기 안내", () => {
  it("AC-4 iPhone 앱 안 브라우저는 첫 봉투 날 옮기기 안내 대신 로그인 권유가 온다", async () => {
    asBrowser(instaIphone);
    render();
    await recordAndOpen();
    expect(await screen.findByText(loginLine)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(moveLine)).toBeNull();
  });

  it("AC-4 iPhone 앱 안 브라우저는 다음 봉투 날 옮기기 안내가 오고, Safari로 여는 링크가 오늘 봉투를 # 뒤에 담으며 보인 날이 남는다", async () => {
    asBrowser(instaIphone);
    const store = promptedYesterday();
    await recordAndOpen("비밀 산책 코스");
    expect(await screen.findByText(moveLine)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(loginLine)).toBeNull();
    const open = screen.getByRole("link", { name: "Safari에서 열기" }).getAttribute("href")!;
    expect(open).toMatch(/^x-safari-https?:\/\/[^?#]+\/ko\/app#h=/);
    expect(carried(open)?.entries).toEqual(store.getState().entries.filter((e) => e.localDate === "2026-11-24"));
    expect(screen.getByRole("button", { name: "링크 복사" })).toBeTruthy();
    expect(track).toHaveBeenCalledWith("handoff_shown", {});
    expect(JSON.stringify(track.mock.calls)).not.toContain("비밀 산책 코스");
    await vi.waitFor(() => expect(store.getState().profiles.at(-1)).toMatchObject({ moveOutHintOn: "2026-11-24" }));
  });

  it("AC-4 Android 앱 안 브라우저는 첫 봉투 날 로그인 권유보다 먼저 옮기기 안내가 오고, 한 번 눌러 Chrome으로 여는 링크를 준다", async () => {
    asBrowser(instaAndroid);
    const store = render();
    const user = await recordAndOpen();
    await noticeLinesSettled();
    expect(screen.queryByText(loginLine)).toBeNull();
    const chrome = await screen.findByRole("link", { name: "Chrome에서 열기" });
    const href = chrome.getAttribute("href")!;
    expect(href).toMatch(/^intent:\/\/[^?#]+\/ko\/app#h=.+#Intent;scheme=https;package=com\.android\.chrome;end$/);
    expect(carried(href)?.entries).toEqual(store.getState().entries);
    chrome.addEventListener("click", (e) => e.preventDefault());
    await user.click(chrome);
    expect(track).toHaveBeenCalledWith("handoff_started", { how: "chrome" });
  });

  it("AC-3 링크를 복사하면 복사했다고 알리고, 못 하면 길게 눌러 복사할 링크를 보인다", async () => {
    asBrowser(instaAndroid);
    render();
    const user = await recordAndOpen();
    // user-event가 setup에서 클립보드를 제 것으로 바꾸므로 그 뒤에 엿본다
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(await screen.findByRole("button", { name: "링크 복사" }));
    expect(writeText.mock.calls[0]?.[0]).toMatch(/\/ko\/app#h=/);
    expect(await screen.findByText(/링크를 복사했어요/)).toBeTruthy();
    expect(track).toHaveBeenCalledWith("handoff_started", { how: "copy" });

    writeText.mockRejectedValueOnce(new Error("blocked"));
    await user.click(screen.getByRole("button", { name: "링크 복사" }));
    expect(await screen.findByText(/복사하지 못했어요/)).toBeTruthy();
    expect(screen.getByText(/\/ko\/app#h=/)).toBeTruthy();
  });

  it("AC-2 보통 브라우저에서는 오지 않는다", async () => {
    asBrowser(safari);
    render();
    await recordAndOpen();
    expect(await screen.findByText(loginLine)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(moveLine)).toBeNull();
  });

  it("AC-5 Android 앱 안 브라우저에서 로그인하러 갔다가 로그인 없이 돌아오면 쪽지를 펴지 않아도 Chrome에서 열기 안내가 온다", async () => {
    asBrowser(instaAndroid);
    render({ loginFailed: true });
    expect(await screen.findByText("여기서는 열리지 않아요. Chrome에서 열어 볼까요?")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Chrome에서 열기" }).getAttribute("href")).toMatch(/^intent:\/\/[^?#]+\/ko\/app#Intent;/);
    expect(track).not.toHaveBeenCalledWith("handoff_shown", {});
  });

  it("AC-5 iPhone 앱 안 브라우저나 보통 브라우저에서는 돌아와도 Chrome 안내가 오지 않는다", async () => {
    for (const ua of [instaIphone, safari]) {
      asBrowser(ua);
      render({ loginFailed: true });
      await screen.findByRole("radio", { name: "좋아" });
      await noticeLinesSettled();
      expect(screen.queryByText(/여기서는 열리지 않아요/)).toBeNull();
      cleanup();
    }
  });
});
