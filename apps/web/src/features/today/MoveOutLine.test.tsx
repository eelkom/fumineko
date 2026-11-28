import { decodeHandoff } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { fakeSync } from "@/test/fakeSync";
import { renderToday } from "./testUtils";

const track = vi.hoisted(() => vi.fn());
vi.mock("@/platform/analytics", () => ({ analytics: { track } }));

const evening = new Date(2026, 10, 24, 21);
const instaIphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 300.0.0.0";
const instaAndroid = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36 Instagram 300.0";
const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const moveLine = "이 창에 남긴 편지는 이 창에만 있어요";
const loginLine = "기록을 지키려면 로그인하세요";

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
const render = () => {
  const repo = createMemoryRepository();
  return renderToday(repo, evening, undefined, (s) => fakeSync(s, repo).sync);
};
const carried = (href: string) => decodeHandoff(href.slice(href.indexOf("#h=") + 3).split("#Intent")[0]!);

describe("바깥 브라우저로 옮기기 안내", () => {
  it("AC-2 AC-3 iPhone 앱 안 브라우저에서 처음 쪽지를 펴면 로그인 권유보다 먼저 옮기기 안내가 오고, Safari로 여는 링크가 오늘 봉투를 # 뒤에 담는다", async () => {
    asBrowser(instaIphone);
    const store = render();
    await recordAndOpen("비밀 산책 코스");
    expect(await screen.findByText(moveLine)).toBeTruthy();
    expect(screen.queryByText(loginLine)).toBeNull();
    const open = screen.getByRole("link", { name: "Safari에서 열기" }).getAttribute("href")!;
    expect(open).toMatch(/^x-safari-https?:\/\/[^?#]+\/ko\/app#h=/);
    expect(carried(open)?.entries).toEqual(store.getState().entries);
    expect(screen.getByRole("button", { name: "링크 복사" })).toBeTruthy();
    expect(track).toHaveBeenCalledWith("handoff_shown", {});
    expect(JSON.stringify(track.mock.calls)).not.toContain("비밀 산책 코스");
  });

  it("AC-3 Android 앱 안 브라우저는 한 번 눌러 Chrome으로 여는 링크를 준다", async () => {
    asBrowser(instaAndroid);
    const store = render();
    const user = await recordAndOpen();
    const chrome = await screen.findByRole("link", { name: "Chrome에서 열기" });
    const href = chrome.getAttribute("href")!;
    expect(href).toMatch(/^intent:\/\/[^?#]+\/ko\/app#h=.+#Intent;scheme=https;package=com\.android\.chrome;end$/);
    expect(carried(href)?.entries).toEqual(store.getState().entries);
    chrome.addEventListener("click", (e) => e.preventDefault());
    await user.click(chrome);
    expect(track).toHaveBeenCalledWith("handoff_started", { how: "chrome" });
  });

  it("AC-3 링크를 복사하면 복사했다고 알리고, 못 하면 길게 눌러 복사할 링크를 보인다", async () => {
    asBrowser(instaIphone);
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
    expect(screen.queryByText(moveLine)).toBeNull();
  });
});
