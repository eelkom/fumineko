import { createSegment, currentProfile, emptyYard, markPaid, receiveSeasonGift, updateProfile, wearInYard, type YardState } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { DecorateScreen } from "./DecorateScreen";

const build = vi.hoisted(() => ({ app: true, active: true }));
vi.mock("@/platform/buildTarget", () => ({
  get isAppBuild() {
    return build.app;
  },
}));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    get available() {
      return build.app;
    },
    status: () => Promise.resolve({ active: build.active, plan: build.active ? "yearly" : null, source: build.active ? "store" : null, trialEndsAt: null, willRenew: build.active, periodEndsAt: null }),
    subscribe: () => () => undefined,
    offers: () => Promise.resolve([]),
  },
}));

afterEach(() => {
  cleanup();
  window.location.hash = "";
});

const NOW = new Date(2026, 11, 14, 13);

function renderScreen(yard?: YardState) {
  const met = new Date(2026, 11, 1, 9);
  const segments = [createSegment({ now: () => met, uuid: () => "72000000-0000-4000-8000-000000000001" }, { source: "gift" })];
  const repo = createMemoryRepository({ segments, ...(yard ? { profiles: [updateProfile(undefined, { yard }, clockAt(NOW))] } : {}) });
  const store = createAppStore(repo, clockAt(NOW));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <DecorateScreen />
    </AppStoreProvider>,
  );
  return store;
}

const preview = () => screen.getByRole("img", { name: "꾸미기 미리보기" });
const choices = () =>
  within(screen.getByRole("tabpanel"))
    .getAllByRole("button")
    .map((b) => b.getAttribute("aria-label") ?? b.textContent);

describe("꾸미기 화면", () => {
  it("AC-1 단골은 머리 탭에서 고르면 미리보기에 바로 입혀지고 마당 상태에 남는다", async () => {
    Object.assign(build, { app: true, active: true });
    const store = renderScreen();
    expect(await screen.findByRole("tab", { name: "머리", selected: true })).toBeTruthy();
    await waitFor(() => expect(choices()).toEqual(["없음", "방울 모자", "빨간 베레모", "잠옷 고깔", "벚꽃 핀", "리본"]));
    await userEvent.click(screen.getByRole("button", { name: "리본" }));
    await waitFor(() => expect(preview().querySelector("[data-item]")?.getAttribute("data-item")).toBe("ribbon"));
    expect(screen.getByRole("button", { name: "리본" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "없음" }).getAttribute("aria-pressed")).toBe("false");
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toEqual({ head: "ribbon" });
    expect(screen.getByText("고르면 바로 마당에 입혀져요.")).toBeTruthy();
  });

  it("AC-5 단골은 마당 탭에서 테마를 고르면 미리보기에 눈이 내리고, 기본 마당을 고르면 그친다", async () => {
    Object.assign(build, { app: true, active: true });
    const store = renderScreen();
    await userEvent.click(await screen.findByRole("button", { name: "방울 모자" }));
    await userEvent.click(screen.getByRole("tab", { name: "마당" }));
    expect(choices()).toEqual(["기본 마당", "눈 오는 마당", "벚꽃 마당"]);
    expect(screen.getByRole("button", { name: "기본 마당" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("눈 오는 마당은 겨울 계절 선물이에요.")).toBeTruthy();
    // 칸 그림은 멈춘 한 장면이다
    expect(screen.getByRole("button", { name: "벚꽃 마당" }).querySelector("[data-weather]")?.hasAttribute("data-still")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "눈 오는 마당" }));
    await waitFor(() => expect(preview().querySelector("[data-weather]")?.getAttribute("data-weather")).toBe("snow"));
    expect(preview().querySelector("[data-weather]")?.hasAttribute("data-still")).toBe(false);
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toEqual({ head: "hat", yard: "snow" });
    await userEvent.click(screen.getByRole("button", { name: "기본 마당" }));
    await waitFor(() => expect(preview().querySelector("[data-weather]")).toBeNull());
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toEqual({ head: "hat" });
  });

  it("AC-5 무료는 마당 탭의 테마 칸도 잠겨 있고 누르면 단골 창을 연다", async () => {
    Object.assign(build, { app: false, active: false });
    const store = renderScreen();
    await userEvent.click(await screen.findByRole("tab", { name: "마당" }));
    expect(choices()).toEqual(["기본 마당", "눈 오는 마당 단골에게 열려요", "벚꽃 마당 단골에게 열려요"]);
    await userEvent.click(screen.getByRole("button", { name: "벚꽃 마당 단골에게 열려요" }));
    expect(await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" })).toBeTruthy();
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toBeUndefined();
  });

  it("AC-1 목 탭에서 목도리를 고르고, 없음을 고르면 그 자리만 벗는다", async () => {
    Object.assign(build, { app: true, active: true });
    const store = renderScreen();
    await userEvent.click(await screen.findByRole("button", { name: "방울 모자" }));
    await userEvent.click(screen.getByRole("tab", { name: "목" }));
    expect(choices()).toEqual(["없음", "노란 목도리", "초록 목도리"]);
    await userEvent.click(screen.getByRole("button", { name: "초록 목도리" }));
    await waitFor(() => expect(currentProfile(store.getState().profiles)?.yard?.wear).toEqual({ head: "hat", neck: "greenScarf" }));
    await userEvent.click(screen.getByRole("button", { name: "없음" }));
    await waitFor(() => expect(currentProfile(store.getState().profiles)?.yard?.wear).toEqual({ head: "hat" }));
    expect(preview().querySelector("[data-item]")?.getAttribute("data-item")).toBe("hat");
  });

  it("AC-1 주소의 #neck으로 열면 목 탭이 먼저 열린다", async () => {
    Object.assign(build, { app: true, active: true });
    window.location.hash = "#neck";
    renderScreen();
    expect(await screen.findByRole("tab", { name: "목", selected: true })).toBeTruthy();
  });

  it.each([
    { app: true, title: "앱의 무료 사용자" },
    { app: false, title: "웹" },
  ])("AC-4 $title는 잠긴 칸을 눌러도 입지 않고 단골 창(앱은 결제 화면, 웹은 단골 시트)이 열린다", async ({ app }) => {
    Object.assign(build, { app, active: false });
    const store = renderScreen();
    const hat = await screen.findByRole("button", { name: "방울 모자 단골에게 열려요" });
    expect(hat.parentElement?.querySelector("[data-lock]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "없음" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/단골이 되면 머리, 목, 마당을 꾸밀 수 있어요./)).toBeTruthy();
    await userEvent.click(hat);
    // jsdom은 dialog의 showModal이 없어 결제 화면을 열린 대화상자로 보지 않으므로, 앱은 결제 화면의 제목으로 본다
    if (app) expect(await screen.findByText("단골이 되면")).toBeTruthy();
    else expect(await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" })).toBeTruthy();
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toBeUndefined();
    expect(preview().querySelector("[data-item]")).toBeNull();
  });

  it("AC-4 무료는 단골 혜택 보기로도 단골 창을 연다", async () => {
    Object.assign(build, { app: false, active: false });
    renderScreen();
    await userEvent.click(await screen.findByRole("button", { name: "단골 혜택 보기" }));
    expect(await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" })).toBeTruthy();
  });

  it("AC-8 결제한 단골이 해지하면 받은 계절 선물만 고를 수 있고, AC-7 맨 위 한 줄이 단골 상자로 간다", async () => {
    Object.assign(build, { app: true, active: false });
    const store = renderScreen(markPaid(receiveSeasonGift(wearInYard(emptyYard(), "head", "beret"), "2026-12-14")));
    expect((await screen.findByRole("link", { name: "입던 옷과 마당은 단골 상자에 있어요" })).getAttribute("href")).toBe("/ko/app/me/decorate/box");
    await waitFor(() => expect(choices()).toEqual(["없음", "방울 모자", "빨간 베레모 단골에게 열려요", "잠옷 고깔 단골에게 열려요", "벚꽃 핀 단골에게 열려요", "리본 단골에게 열려요"]));
    // 상자에 넣어 둔 베레모는 단골이 아니라 보이지 않는다
    expect(preview().querySelector("[data-item]")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "방울 모자" }));
    await waitFor(() => expect(preview().querySelector("[data-item]")?.getAttribute("data-item")).toBe("hat"));
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toEqual({ head: "hat" });
    // 입힌 선물은 없음 칸으로 벗긴다
    await userEvent.click(screen.getByRole("button", { name: "없음" }));
    await waitFor(() => expect(preview().querySelector("[data-item]")).toBeNull());
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toBeUndefined();
  });

  it("AC-7 단골이 아니면 없음 칸이 감춰 둔 옷을 지우지 않는다", async () => {
    Object.assign(build, { app: true, active: false });
    const store = renderScreen(wearInYard(emptyYard(), "head", "beret"));
    await userEvent.click(await screen.findByRole("button", { name: "없음" }));
    await new Promise((r) => setTimeout(r, 50));
    expect(currentProfile(store.getState().profiles)?.yard?.wear).toEqual({ head: "beret" });
  });

  it("AC-7 체험만 하고 끝났으면 계절 선물도 잠겨 있고, 넣어 둔 것이 없으면 단골 상자 줄이 없다", async () => {
    Object.assign(build, { app: true, active: false });
    renderScreen(receiveSeasonGift(emptyYard(), "2026-12-14"));
    await waitFor(() => expect(choices()).toContain("방울 모자 단골에게 열려요"));
    expect(screen.queryByRole("link", { name: "입던 옷과 마당은 단골 상자에 있어요" })).toBeNull();
  });
});
