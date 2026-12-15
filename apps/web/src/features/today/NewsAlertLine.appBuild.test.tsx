import { createEntry, createSegment, setNewsEnabled, setNotesEnabled, type Entry, type Profile, type Segment } from "@fumineko/domain";
import { cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deviceMemoryKey } from "@/platform/deviceMemory";
import { createMemoryRepository } from "@/platform/storage";
import { clockAt } from "@/test/clock";
import { fakeSync } from "@/test/fakeSync";
import { noticeLinesSettled, renderToday } from "./testUtils";

vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));
vi.mock("@/platform/analytics", () => ({ analytics: { track: vi.fn() } }));
const reported = vi.hoisted(() => vi.fn());
vi.mock("@/platform/reportError", () => ({ reportError: reported }));
const request = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock("@/platform/newsAlert/localAlerts", () => ({ localAlerts: { request, permission: async () => "granted", replace: async () => undefined } }));

const LOGIN_LINE = "로그인해 두면 폰을 바꿔도 지금까지의 편지가 그대로 남아요.";
const ASK = "후미의 소식이 오면 알려 줄까요?";

/** 쪽지를 끈 손님이 이미 봉투를 보낸 날들. 쪽지를 끄면 봉투를 보낸 직후 안내 자리가 보인다 */
function seed(days: number[], { newsOff = false } = {}) {
  const entries: Entry[] = [];
  const segments: Segment[] = [];
  for (const day of days) {
    const deps = clockAt(new Date(2026, 10, day, 21));
    const e = createEntry(deps, { mood: 4 });
    entries.push(e);
    segments.push(createSegment(deps, { source: "daily_entry", refId: e.id, mood: 4 }));
  }
  const at = clockAt(new Date(2026, 10, 1, 9));
  let profile: Profile = setNotesEnabled(undefined, false, at);
  if (newsOff) profile = setNewsEnabled(profile, false, at);
  return createMemoryRepository({ entries, segments, profiles: [profile] });
}

async function sendOn(day: number, repo: ReturnType<typeof seed>, mood = "좋아") {
  renderToday(repo, new Date(2026, 10, day, 21), (s) => fakeSync(s, repo).sync);
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  return user;
}

beforeEach(() => {
  request.mockResolvedValue(true);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

describe("앱의 소식 알림 물음", () => {
  it("AC-1 두 번째로 보낸 날에는 묻지 않고 기록 지키기 안내가 온다", async () => {
    await sendOn(2, seed([1]));
    expect(await screen.findByText(LOGIN_LINE)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(ASK)).toBeNull();
  });

  it("AC-1 세 번째로 보낸 날 기록 지키기 안내 대신 묻는다", async () => {
    await sendOn(3, seed([1, 2]));
    expect(await screen.findByText(ASK)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(LOGIN_LINE)).toBeNull();
  });

  it("AC-1 힘들어나 별로야를 고른 날은 묻지 않는다", async () => {
    await sendOn(3, seed([1, 2]), "별로야");
    expect(await screen.findByRole("heading", { name: /오늘 보낸 봉투/ })).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(ASK)).toBeNull();
  });

  it("AC-1 소식을 끈 사람에게는 묻지 않는다", async () => {
    await sendOn(3, seed([1, 2], { newsOff: true }));
    expect(await screen.findByText(LOGIN_LINE)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(ASK)).toBeNull();
  });

  it("AC-2 알려 줘요를 누르면 기기 허용을 묻고 켜짐으로 남으며, 그날은 기록 지키기 안내도 오지 않는다", async () => {
    const user = await sendOn(3, seed([1, 2]));
    await user.click(await screen.findByRole("button", { name: "알려 줘요" }));
    expect(request).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(screen.queryByText(ASK)).toBeNull());
    expect(localStorage.getItem(deviceMemoryKey("news-alert"))).toBe("on|2026-11-03");
    await noticeLinesSettled();
    expect(screen.queryByText(LOGIN_LINE)).toBeNull();
  });

  it("AC-2 괜찮아요는 허용을 묻지 않고, 다음 봉투를 보낸 날에는 다시 묻지 않고 기록 지키기 안내가 온다", async () => {
    const repo = seed([1, 2]);
    const user = await sendOn(3, repo);
    await user.click(await screen.findByRole("button", { name: "괜찮아요" }));
    await vi.waitFor(() => expect(screen.queryByText(ASK)).toBeNull());
    expect(request).not.toHaveBeenCalled();
    cleanup();
    await sendOn(4, repo);
    expect(await screen.findByText(LOGIN_LINE)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(ASK)).toBeNull();
  });

  it("허용 창이 실패하면 답을 남기지 않고 물음을 그대로 둔다", async () => {
    request.mockRejectedValue(new Error("request failed"));
    const user = await sendOn(3, seed([1, 2]));
    await user.click(await screen.findByRole("button", { name: "알려 줘요" }));
    await vi.waitFor(() => expect(reported).toHaveBeenCalledOnce());
    expect((reported.mock.calls[0]![0] as Error).message).toBe("request failed");
    await vi.waitFor(() => expect(screen.getByRole("button", { name: "알려 줘요" })).toHaveProperty("disabled", false));
    expect(screen.getByText(ASK)).toBeTruthy();
    expect(localStorage.getItem(deviceMemoryKey("news-alert"))).toBeNull();
  });
});
