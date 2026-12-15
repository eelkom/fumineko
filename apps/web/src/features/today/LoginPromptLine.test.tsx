import { createEntry, createSegment, markHomeScreenHintShown, markLoginPromptShown, updateProfile } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { fakeSync } from "@/test/fakeSync";
import type { SyncController } from "@/store/syncController";
import { noticeLinesSettled, renderToday } from "./testUtils";
import { clockAt } from "@/test/clock";

const evening = new Date(2026, 10, 24, 21);
/** 앱 안 브라우저에서 처음 기록한 날은 옮기기 안내가 오므로, 그 전날 한 번 기록한 저장소 */
const recordedYesterday = () => {
  const deps = clockAt(new Date(2026, 10, 23, 21));
  const first = createEntry(deps, { mood: 4 });
  return createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })] });
};
const instaAndroid = "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36 Instagram 300.0";
const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
// 1년 배달이 화면에 없어 첫 권유부터 지금까지의 편지를 말한다
const loginLine = "로그인해 두면 폰을 바꿔도 지금까지의 편지가 그대로 남아요.";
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

/** 쪽지를 끈 사람의 저장소. yesterday면 전날 한 번 기록했다 */
const notesOffRepo = ({ yesterday = false } = {}) => {
  const deps = clockAt(new Date(2026, 10, 23, 21));
  const first = createEntry(deps, { mood: 4 });
  const records = yesterday ? { entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })] } : {};
  return createMemoryRepository({ ...records, profiles: [updateProfile(undefined, { notesOff: true }, deps)] });
};

/** 쪽지를 끈 사람이 봉투를 보낸다. 펼 쪽지가 없다 */
async function sendOnly(mood = "좋아") {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  return user;
}

/** 세션 읽기를 붙잡아 두는 문. open을 부르면 세션을 다 읽는다 */
const sessionGate = () => {
  let open = () => {};
  const read = new Promise<void>((resolve) => (open = resolve));
  return { read, open: () => open() };
};

describe("로그인 권유 한 줄", () => {
  it("AC-1 AC-8 처음 기록하고 쪽지를 펴면 로그인 권유가 저장 위치 줄 없이 오고 홈 화면 안내는 오지 않으며, 괜찮아요를 누르면 사라진다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    const store = renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    const user = await recordAndOpen();
    expect(await screen.findByText(loginLine)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(/이 브라우저에만/)).toBeNull();
    expect(screen.queryByText(homeLine)).toBeNull();
    await vi.waitFor(() => expect(store.getState().profiles[0]).toMatchObject({ loginPromptOn: "2026-11-24", loginPromptCount: 1 }));
    await user.click(screen.getByRole("button", { name: "괜찮아요" }));
    await vi.waitFor(() => expect(screen.queryByText(loginLine)).toBeNull());
  });

  it("AC-8 간격이 지나 다시 오는 권유도 첫 권유와 같은 지금까지의 편지를 말한다", async () => {
    asBrowser(iphone);
    const deps = clockAt(new Date(2026, 10, 10, 21));
    const first = createEntry(deps, { mood: 4 });
    const repo = createMemoryRepository({
      entries: [first],
      segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })],
      profiles: [markHomeScreenHintShown(markLoginPromptShown(undefined, "2026-11-10", deps), "2026-11-10", deps)],
    });
    renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    await recordAndOpen();
    expect(await screen.findByText(loginLine)).toBeTruthy();
  });

  it("AC-2 처음 기록한 날이라도 힘들어를 고르면 권유가 오지 않는다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    const store = renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    await recordAndOpen("힘들어");
    await noticeLinesSettled();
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
    renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    await recordAndOpen();
    expect(await screen.findByText(homeLine)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(loginLine)).toBeNull();
  });

  it("AC-3 AC-4 보통 브라우저에서 Google로 로그인을 누르면 시트 없이 지금 화면으로 돌아오도록 Google로 보낸다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    let calls: ReturnType<typeof fakeSync>["calls"] | undefined;
    renderToday(repo, evening, (s) => {
      const made = fakeSync(s, repo);
      calls = made.calls;
      return made.sync;
    });
    const user = await recordAndOpen();
    await user.click(await screen.findByRole("button", { name: "Google로 로그인" }));
    await vi.waitFor(() => expect(calls?.signIn).toEqual([{ method: "google", to: location.href }]));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-2 AC-3 앱 안 브라우저에서 누르면 바깥 브라우저를 권하는 시트가 열리고, 거절하고 여기서 로그인하면 Google로 보낸다", async () => {
    asBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Instagram 300.0");
    const repo = recordedYesterday();
    let calls: ReturnType<typeof fakeSync>["calls"] | undefined;
    renderToday(repo, evening, (s) => {
      const made = fakeSync(s, repo);
      calls = made.calls;
      return made.sync;
    });
    const user = await recordAndOpen();
    await user.click(await screen.findByRole("button", { name: "Google로 로그인" }));
    const sheet = await screen.findByRole("dialog", { name: "Safari나 Chrome에서 열어 볼까요?" });
    expect(sheet.textContent).toContain("주소 복사");
    expect(calls?.signIn).toEqual([]);
    await user.click(screen.getByRole("button", { name: "여기서 로그인할게요" }));
    await vi.waitFor(() => expect(calls?.signIn).toEqual([{ method: "google", to: location.href }]));
  });

  it("AC-2 LINE에서도 바로 옮기지 않고 시트를 열어 브라우저에서 열기 링크를 준다", async () => {
    asBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Line/14.0.0");
    const repo = recordedYesterday();
    renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    const user = await recordAndOpen();
    await user.click(await screen.findByRole("button", { name: "Google로 로그인" }));
    const sheet = await screen.findByRole("dialog", { name: "Safari나 Chrome에서 열어 볼까요?" });
    const link = within(sheet).getByRole("link", { name: "브라우저에서 열기" });
    expect(link.getAttribute("href")).toContain("openExternalBrowser=1");
    expect(within(sheet).getByRole("button", { name: "여기서 로그인할게요" })).toBeTruthy();
  });});

describe("쪽지를 끈 사람과 로그인 확인 전의 기록 지키기 안내", () => {
  it("AC-1 쪽지를 끈 사람은 처음 봉투를 보낸 직후 쪽지 없이 로그인 권유가 오고 횟수를 1 쓴다", async () => {
    asBrowser(iphone);
    const repo = notesOffRepo();
    const store = renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    await sendOnly();
    expect(await screen.findByText(loginLine)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /답장이 왔어요/ })).toBeNull();
    await vi.waitFor(() => expect(store.getState().profiles[0]).toMatchObject({ loginPromptOn: "2026-11-24", loginPromptCount: 1 }));
  });

  it("AC-2 쪽지를 끈 사람은 두 번째 기록한 날 봉투를 보낸 직후 홈 화면 안내가 온다", async () => {
    asBrowser(iphone);
    const deps = clockAt(new Date(2026, 10, 23, 21));
    const first = createEntry(deps, { mood: 4 });
    const shown = markLoginPromptShown(updateProfile(undefined, { notesOff: true }, deps), "2026-11-23", deps);
    const repo = createMemoryRepository({ entries: [first], segments: [createSegment(deps, { source: "daily_entry", refId: first.id, mood: 4 })], profiles: [shown] });
    renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    await sendOnly();
    expect(await screen.findByText(homeLine)).toBeTruthy();
    await noticeLinesSettled();
    expect(screen.queryByText(loginLine)).toBeNull();
  });

  it("AC-1 쪽지를 끈 사람은 그날 봉투를 보낸 뒤 화면을 다시 열어도 권유가 같은 자리에 있다", async () => {
    asBrowser(iphone);
    const deps = clockAt(evening);
    const sent = createEntry(deps, { mood: 4 });
    const profile = markLoginPromptShown(updateProfile(undefined, { notesOff: true }, deps), "2026-11-24", deps);
    const repo = createMemoryRepository({ entries: [sent], segments: [createSegment(deps, { source: "daily_entry", refId: sent.id, mood: 4 })], profiles: [profile] });
    renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    expect(await screen.findByText(loginLine)).toBeTruthy();
  });

  it("AC-1 쪽지를 끈 사람이 Android 앱 안 브라우저에서 로그인하지 못하고 돌아오면 Chrome 안내가 그날의 안내보다 앞선다", async () => {
    asBrowser(instaAndroid);
    const repo = notesOffRepo();
    renderToday(repo, evening, (s) => fakeSync(s, repo, null, { loginFailed: true }).sync);
    await sendOnly();
    expect(await screen.findByText("여기서는 열리지 않아요. Chrome에서 열어 볼까요?")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Chrome에서 열기" })).toHaveLength(1);
    await noticeLinesSettled();
    expect(screen.queryByText(loginLine)).toBeNull();
  });

  it("AC-7 권유가 보인 뒤 같은 날 기분을 힘들어로 고쳐도 권유는 거두지 않는다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    const store = renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    await recordAndOpen();
    expect(await screen.findByText(loginLine)).toBeTruthy();
    const sent = store.getState().entries[0];
    if (!sent) throw new Error("기록이 없다");
    await store.getState().editEntry(sent.id, { mood: 1 });
    await vi.waitFor(() => expect(store.getState().entries[0]?.mood).toBe(1));
    expect(screen.getByText(loginLine)).toBeTruthy();
    expect(store.getState().profiles[0]?.loginPromptCount).toBe(1);
  });

  it("AC-3 로그인 상태를 읽는 동안에는 쪽지를 펴도 안내가 오지 않고 횟수를 쓰지 않으며, 로그인했으면 끝내 오지 않는다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    const gate = sessionGate();
    let sync: SyncController | undefined;
    const store = renderToday(repo, evening, (s) => (sync = fakeSync(s, repo, { id: "u1" }, { restore: true, sessionRead: gate.read }).sync));
    await recordAndOpen();
    await noticeLinesSettled();
    expect(screen.queryByText(loginLine)).toBeNull();
    expect(store.getState().profiles[0]?.loginPromptCount).toBeUndefined();
    gate.open();
    await vi.waitFor(() => expect(sync?.getState()).toMatchObject({ authKnown: true, signedIn: true }));
    await noticeLinesSettled();
    expect(screen.queryByText(loginLine)).toBeNull();
    expect(store.getState().profiles[0]?.loginPromptCount).toBeUndefined();
  });

  it("AC-4 로그인 상태를 읽어 보니 로그인하지 않았으면 그때 권유가 온다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    const gate = sessionGate();
    const store = renderToday(repo, evening, (s) => fakeSync(s, repo, null, { restore: true, sessionRead: gate.read }).sync);
    await recordAndOpen();
    await noticeLinesSettled();
    expect(screen.queryByText(loginLine)).toBeNull();
    expect(store.getState().profiles[0]?.loginPromptCount).toBeUndefined();
    gate.open();
    expect(await screen.findByText(loginLine)).toBeTruthy();
    await vi.waitFor(() => expect(store.getState().profiles[0]?.loginPromptCount).toBe(1));
  });
});

describe("오늘 화면 저장 안내", () => {
  it("AC-1 로그인하지 않아도 오늘 화면에 상시 저장 안내 줄과 로그인 링크가 없다", async () => {
    asBrowser(iphone);
    const repo = createMemoryRepository();
    renderToday(repo, evening, (s) => fakeSync(s, repo).sync);
    await screen.findByRole("radio", { name: "좋아" });
    await noticeLinesSettled();
    expect(screen.queryByText(/이 브라우저에만 저장돼요/)).toBeNull();
    expect(screen.queryByRole("button", { name: "로그인해서 지키기" })).toBeNull();
  });
});
