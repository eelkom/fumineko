import { completeWelcome, createEntry, petName, type DomainDeps } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { clockAt, renderToday } from "./testUtils";
import { TodayRoute } from "./TodayRoute";

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(), usePathname: () => "/ko/app" }));
const reported = vi.hoisted(() => [] as unknown[]);
vi.mock("@/platform/reportError", () => ({ reportError: (e: unknown) => reported.push(e) }));

afterEach(cleanup);
const evening = new Date(2026, 10, 26, 21);

function renderRoute(repo = createMemoryRepository(), deps: DomainDeps = clockAt(evening)) {
  const store = createAppStore(repo, deps);
  renderWithIntl(
    <AppStoreProvider store={store}>
      <TodayRoute />
    </AppStoreProvider>,
  );
  return store;
}

async function recordAndOpen(mood = "좋아") {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: mood }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  await user.click(await screen.findByRole("button", { name: /쪽지가 왔어요/ }));
  return user;
}

describe("환영 한 장", () => {
  it("AC-1 첫 방문이면 환영 한 장과 선물 마디 두 개가 보이고, 넘기면 오늘 화면이다", async () => {
    const repo = createMemoryRepository();
    renderRoute(repo);
    expect(await screen.findByRole("heading", { level: 1, name: "기분 한 번 누르면, 곁에서 한마디 건네요" })).toBeTruthy();
    expect(screen.getByText("환영 선물로 마디 두 개(10cm)를 받았어요")).toBeTruthy();
    await userEvent.setup().click(screen.getByRole("button", { name: "시작하기" }));
    expect(await screen.findByRole("radio", { name: "좋아" })).toBeTruthy();
    expect(screen.getByText("허리 10cm")).toBeTruthy();
    cleanup();
    renderRoute(repo);
    expect(await screen.findByRole("radio", { name: "좋아" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "시작하기" })).toBeNull();
  });

  it("AC-1 이미 기록이 있는 사람에게는 보이지 않는다", async () => {
    renderRoute(createMemoryRepository({ entries: [createEntry(clockAt(new Date(2026, 10, 20, 9)), { mood: 3 })] }));
    expect(await screen.findByRole("radio", { name: "좋아" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "시작하기" })).toBeNull();
  });
});

describe("첫 쪽지 뒤 이름 정하기", () => {
  // 환영은 그날 아침에 넘겼다. 시계가 고정이라 같은 시각에 고치면 병합 규칙이 어느 쪽을 남길지 테스트가 정하지 못한다
  const welcomed = () => createMemoryRepository({ profiles: [completeWelcome(undefined, clockAt(new Date(2026, 10, 26, 8)))] });

  it("AC-2 쪽지를 펴기 전에는 이름 칸이 없고, 편 뒤 쪽지 아래에 보인다", async () => {
    renderToday(welcomed(), evening);
    const user = userEvent.setup();
    await user.click(await screen.findByRole("radio", { name: "좋아" }));
    await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
    await screen.findByRole("button", { name: /쪽지가 왔어요/ });
    expect(screen.queryByRole("textbox", { name: "새 이름" })).toBeNull();
    await user.click(screen.getByRole("button", { name: /쪽지가 왔어요/ }));
    const note = screen.getByRole("region", { name: "오늘의 쪽지" });
    expect(within(note).getByRole("textbox", { name: "새 이름" })).toBeTruthy();
  });

  it("AC-2 건너뛰면 후미로 남고 이름 칸이 다시 보이지 않는다", async () => {
    const repo = welcomed();
    const store = renderToday(repo, evening);
    const user = await recordAndOpen();
    await user.click(screen.getByRole("button", { name: "건너뛰기" }));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: "새 이름" })).toBeNull(), { timeout: 3000 });
    expect(petName(store.getState().profiles, "fumi")).toBeNull();
    expect(screen.getByText("후미", { selector: "p" })).toBeTruthy();
  });

  it("AC-3 정한 이름이 쪽지 서명에 쓰이고, 저장에 실패해도 오류 보고에 이름이 실리지 않는다", async () => {
    const repo = welcomed();
    renderToday(repo, evening);
    const user = await recordAndOpen();
    await user.type(screen.getByRole("textbox", { name: "새 이름" }), "  콩이  ");
    await user.click(screen.getByRole("button", { name: "정하기" }));
    expect(await screen.findByText("콩이", { selector: "p" }, { timeout: 3000 })).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "새 이름" })).toBeNull();

    cleanup();
    reported.length = 0;
    const failing = welcomed();
    const store = renderToday(failing, evening);
    const user2 = await recordAndOpen();
    failing.write = () => Promise.reject(new Error("quota exceeded"));
    await user2.type(screen.getByRole("textbox", { name: "새 이름" }), "콩이");
    await user2.click(screen.getByRole("button", { name: "정하기" }));
    await waitFor(() => expect(reported).toHaveLength(1), { timeout: 3000 });
    expect(petName(store.getState().profiles, "fumi")).toBeNull();
    expect(reported.map(String).join(" ")).not.toContain("콩이");
  });
});
