import { createEntry, createSegment } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { fakeSync } from "@/test/fakeSync";
import { renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

// 앱 빌드. 같은 조건의 웹 빌드는 useKeepSafe.test.tsx의 AC-6이 홈 화면 안내를 본다
vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));
vi.mock("@/platform/analytics", () => ({ analytics: { track: vi.fn() } }));

const evening = new Date(2026, 10, 24, 21);
/** Capacitor 웹뷰의 사용자 에이전트(Safari 표시가 없다) */
const appWebView = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("앱 빌드의 기록 지키기 안내", () => {
  it("AC-6 둘째 기록한 날 답장을 닫아도 홈 화면에 두기 안내가 오지 않는다", async () => {
    vi.stubGlobal("navigator", { ...navigator, userAgent: appWebView, maxTouchPoints: 5 });
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const first = createEntry(deps, { mood: 4 });
    const repo = createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })] });
    renderToday(repo, evening, (s) => {
      const { sync } = fakeSync(s, repo);
      sync.setState({ status: "synced", signedIn: true, email: "a@example.com" });
      return sync;
    });
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
    await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
    expect(screen.queryByText(/홈 화면에 두면/)).toBeNull();
    expect(screen.queryByRole("button", { name: "방법 보기" })).toBeNull();
  });
});
