import { createEntry, type DomainDeps, yearLettersEnabled } from "@fumineko/domain";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { fakeSync } from "@/test/fakeSync";
import { renderWithIntl } from "@/test/renderWithIntl";
import { MyPage } from "./MyPage";
import { renderMe } from "./testUtils";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));

afterEach(cleanup);

let n = 0;
const on = (y: number, m: number, d: number, extra: { isSample?: boolean } = {}) => {
  const deps: DomainDeps = { now: () => new Date(y, m - 1, d, 21), uuid: () => `30000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };
  return { ...createEntry(deps, { mood: 3 }), ...extra };
};
const TODAY = new Date(2026, 10, 24, 9);

describe("후미 탭 내 기록", () => {
  it("AC-3 받은 답장과 보낸 봉투 줄은 후미 탭에 없다(돌아보기로 옮겼다)", async () => {
    renderMe(createMemoryRepository({ entries: [on(2026, 11, 24)] }), TODAY);
    await screen.findByRole("heading", { level: 1, name: "후미" });
    expect(screen.queryByRole("link", { name: /받은 답장|보낸 봉투/ })).toBeNull();
  });
});

describe("후미 탭 머리", () => {
  it("AC-3 머리는 후미이고 오른쪽 톱니가 설정 화면으로 간다. 계정, 알림, 약관은 탭에 없다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    expect(await screen.findByRole("heading", { level: 1, name: "후미" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "설정" }).getAttribute("href")).toBe("/ko/app/me/settings");
    expect(screen.queryByRole("region", { name: "계정" })).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("region", { name: "약관과 정책" })).toBeNull();
  });
});

// 보류한 기능이라 웹 앱 화면에 입구가 없다. 복원할 때 skip을 걷어 되살린다
describe.skip("1년 배달 설정", () => {
  it("AC-4 설정에서 1년 배달을 끄고 켤 수 있고, 다시 열어도 그대로다", async () => {
    const repo = createMemoryRepository();
    const store = renderMe(repo, TODAY);
    const toggle = await screen.findByRole("checkbox", { name: "1년 배달 받기" });
    expect(toggle).toHaveProperty("checked", true);
    await userEvent.setup().click(toggle);
    await waitFor(() => expect(yearLettersEnabled(store.getState().profiles)).toBe(false));
    cleanup();
    renderMe(repo, TODAY);
    expect(await screen.findByRole("checkbox", { name: "1년 배달 받기" })).toHaveProperty("checked", false);
  });
});

describe("후미 탭 구성", () => {
  it("AC-5 머리 아래에 받은 내용(후미네 마당)이 오고 같이 놀기, 짝꿍, 우표첩은 없다", async () => {
    renderMe(createMemoryRepository(), TODAY, <p>마당 자리</p>);
    const head = await screen.findByRole("heading", { level: 1, name: "후미" });
    expect(head.compareDocumentPosition(screen.getByText("마당 자리")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryAllByRole("region")).toEqual([]);
    expect(screen.queryByText(/같이 놀기|짝꿍|우표첩/)).toBeNull();
  });
});

describe("로그인 전 한 줄", () => {
  const LINE = "기록이 이 브라우저에만 있어요";
  const renderWithSync = (state: "guest" | "signedIn" | "unknown") => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clockAt(TODAY));
    const { sync, calls } = fakeSync(store, repo, state === "signedIn" ? { id: "u1", email: "fumi@example.com" } : null);
    if (state === "signedIn") sync.setState({ status: "synced", signedIn: true, email: "fumi@example.com" });
    // 로그인한 흔적이 있어 세션을 읽는 중이면 손님인지 아직 모른다
    if (state === "unknown") sync.setState({ authKnown: false });
    renderWithIntl(
      <AppStoreProvider store={store} sync={sync}>
        <MyPage />
      </AppStoreProvider>,
    );
    return calls;
  };

  it("AC-3 로그인하지 않았으면 머리 아래에 한 줄이 있고, 로그인하고 지키기가 로그인을 시작한다", async () => {
    const calls = renderWithSync("guest");
    const line = await screen.findByText(LINE);
    const intro = screen.getByRole("heading", { level: 1, name: "후미" });
    expect(intro.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "로그인하고 지키기" }));
    await waitFor(() => expect(calls.signIn).toHaveLength(1));
  });

  it("AC-3 로그인했으면 한 줄이 없다", async () => {
    renderWithSync("signedIn");
    await screen.findByRole("heading", { level: 1, name: "후미" });
    expect(screen.queryByText(LINE)).toBeNull();
  });

  it("AC-3 세션을 읽는 중이라 손님인지 모르면 한 줄을 보이지 않는다", async () => {
    renderWithSync("unknown");
    await screen.findByRole("heading", { level: 1, name: "후미" });
    expect(screen.queryByText(LINE)).toBeNull();
  });

  it("AC-3 로그인을 쓸 수 없는 곳에서는 한 줄이 없다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    await screen.findByRole("heading", { level: 1, name: "후미" });
    expect(screen.queryByText(LINE)).toBeNull();
  });
});
