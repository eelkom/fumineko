import { chooseCharacter, createEntry, currentCompanion, type DomainDeps, yearLettersEnabled } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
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
  it("AC-5 받은 답장(간직한 장 수)과 보낸 봉투(통 수) 줄이 각 목록 화면으로 간다. 예시와 지운 기록은 세지 않는다", async () => {
    const entries = [{ ...on(2026, 11, 22), noteKept: true as const }, on(2026, 11, 24), on(2026, 11, 23, { isSample: true })];
    renderMe(createMemoryRepository({ entries }), TODAY);
    const records = await screen.findByRole("region", { name: "내 기록" });
    const links = within(records).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["받은 답장 간직한 1장", "/ko/app/me/replies"],
      ["보낸 봉투 2통", "/ko/app/me/envelopes"],
    ]);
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
describe.skip("짝꿍", () => {
  it("AC-4 처음에는 후미만이 골라져 있고, 포테를 짝꿍으로 고르면 놀기 무대는 후미 그대로이며 마디와 기록도 그대로다", async () => {
    const repo = createMemoryRepository({ entries: [on(2026, 11, 24)] });
    const store = renderMe(repo, TODAY);
    const group = await screen.findByRole("group", { name: "짝꿍" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.closest("label")?.textContent)).toEqual(["후미만", "소바", "포테", "유즈"]);
    expect(within(group).getByRole("radio", { name: "후미만" })).toHaveProperty("checked", true);
    const before = { entries: store.getState().entries, segments: store.getState().segments };

    const stage = () => screen.getByRole("region", { name: "같이 놀기" }).querySelector("svg[data-character]");
    expect(stage()?.getAttribute("data-character")).toBe("fumi");
    await userEvent.setup().click(within(group).getByRole("radio", { name: "포테" }));
    await waitFor(() => expect(currentCompanion(store.getState().profiles)).toBe("pote"));
    expect(stage()?.getAttribute("data-character")).toBe("fumi");
    expect(within(group).getByRole("radio", { name: /포테/ })).toHaveProperty("checked", true);
    expect({ entries: store.getState().entries, segments: store.getState().segments }).toEqual(before);
    expect(screen.getByText(/편지는 늘 후미가 써요/)).toBeTruthy();
  });

  it("AC-4 고른 짝꿍 칸에만 물어 온 답장 수가 보인다", async () => {
    renderMe(createMemoryRepository({ entries: [on(2026, 11, 22), on(2026, 11, 24)], profiles: [chooseCharacter(undefined, "yuzu", clockAt(TODAY))] }), TODAY);
    const group = await screen.findByRole("group", { name: "짝꿍" });
    expect(within(group).getByRole("radio", { name: /유즈/ }).closest("label")?.textContent).toBe("유즈답장 2통 물어 옴");
    expect(within(group).getByRole("radio", { name: "소바" }).closest("label")?.textContent).toBe("소바");
  });

  it("AC-4 고른 짝꿍이 다시 열어도 골라져 있다", async () => {
    const repo = createMemoryRepository();
    renderMe(repo, TODAY);
    await userEvent.setup().click(await screen.findByRole("radio", { name: "유즈" }));
    await waitFor(async () => expect((await repo.profiles.getAll())[0]?.character).toBe("yuzu"));
    cleanup();
    renderMe(repo, TODAY);
    expect(await screen.findByRole("radio", { name: /유즈/ })).toHaveProperty("checked", true);
  });

  it("마이페이지 글에 품종명이 없다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    await screen.findByRole("group", { name: "짝꿍" });
    expect(document.body.textContent).not.toMatch(/닥스|코기|먼치킨|오리엔탈/);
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
  it("AC-3 위에서부터 소개, 같이 놀기, 내 기록, 우표첩이다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    await screen.findByRole("region", { name: "후미 우표첩" });
    expect(screen.getAllByRole("region").map((r) => r.querySelector("h2")?.textContent)).toEqual(["후미", "같이 놀기", "내 기록", "후미 우표첩"]);
  });

  it("AC-3 이름을 아직 정하지 않았으면 이름 지어 주기가 이름 칸 시트를 열고, 정하면 시트가 닫히고 그 이름이 된다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "이름 지어 주기" }));
    const sheet = await screen.findByRole("dialog", { name: "이름 지어 주기" });
    await user.type(within(sheet).getByRole("textbox"), "콩이");
    await user.click(within(sheet).getByRole("button", { name: "정하기" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByRole("heading", { level: 2, name: "콩이" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "이름 지어 주기" })).toBeNull();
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

  it("AC-3 로그인하지 않았으면 소개와 같이 놀기 사이에 한 줄이 있고, 로그인하고 지키기가 로그인을 시작한다", async () => {
    const calls = renderWithSync("guest");
    const line = await screen.findByText(LINE);
    const intro = screen.getByRole("region", { name: "후미" });
    const play = screen.getByRole("region", { name: "같이 놀기" });
    expect(intro.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(line.compareDocumentPosition(play) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "로그인하고 지키기" }));
    await waitFor(() => expect(calls.signInWithGoogle).toHaveLength(1));
  });

  it("AC-3 로그인했으면 한 줄이 없다", async () => {
    renderWithSync("signedIn");
    await screen.findByRole("region", { name: "후미 우표첩" });
    expect(screen.queryByText(LINE)).toBeNull();
  });

  it("AC-3 세션을 읽는 중이라 손님인지 모르면 한 줄을 보이지 않는다", async () => {
    renderWithSync("unknown");
    await screen.findByRole("region", { name: "후미 우표첩" });
    expect(screen.queryByText(LINE)).toBeNull();
  });

  it("AC-3 로그인을 쓸 수 없는 곳에서는 한 줄이 없다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    await screen.findByRole("region", { name: "후미 우표첩" });
    expect(screen.queryByText(LINE)).toBeNull();
  });
});
