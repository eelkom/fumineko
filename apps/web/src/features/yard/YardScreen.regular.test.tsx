import { createSegment, emptyYard, updateProfile, type Wear } from "@fumineko/domain";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { YardScreen } from "./YardScreen";

const build = vi.hoisted(() => ({ app: true, active: true, pending: false }));
vi.mock("@/platform/buildTarget", () => ({
  get isAppBuild() {
    return build.app;
  },
}));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    available: true,
    // pending이면 스토어가 끝내 답하지 않는다(단골 확인 전)
    status: () =>
      build.pending
        ? new Promise(() => undefined)
        : Promise.resolve({ active: build.active, plan: build.active ? "yearly" : null, source: build.active ? "store" : null, trialEndsAt: null, willRenew: build.active, periodEndsAt: null }),
    subscribe: () => () => undefined,
    // 결제 화면이 묻는 상품 목록. 이 시험은 결제 화면이 열리는지만 본다
    offers: () => new Promise(() => undefined),
  },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** 12월 1일에 처음 만나 12월 14일(만난 지 14일, 셋이 모이는 날) 낮 1시에 마당을 연다 */
async function renderYard(hour = 13, wear?: Wear) {
  const now = new Date(2026, 11, 14, hour);
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
  vi.setSystemTime(now);
  const met = new Date(2026, 11, 1, 9);
  const profiles = wear ? [updateProfile(undefined, { yard: { ...emptyYard(), wear } }, { now: () => met })] : [];
  const repo = createMemoryRepository({ segments: [createSegment({ now: () => met, uuid: () => "71000000-0000-4000-8000-000000000001" }, { source: "gift" })], profiles });
  renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(now))}>
      <YardScreen />
    </AppStoreProvider>,
  );
  await screen.findByRole("heading", { name: "후미네 마당" });
}

describe("단골 마당의 날마다 친구", () => {
  it("AC-1 단골로 확인되면 모이는 날 세 친구가 마당에 오고 만난 친구에 더해진다", async () => {
    Object.assign(build, { app: true, active: true, pending: false });
    await renderYard();
    for (const name of ["소바", "포테", "유즈"]) expect(await screen.findByRole("button", { name })).toBeTruthy();
    await waitFor(() => expect(screen.getByText("3명")).toBeTruthy());
    // 단골 낮이라 햇살이 비친다
    expect(document.querySelector("[data-part='sun-beams']")).not.toBeNull();
  });

  it("AC-1 밤 9시가 지나면 친구는 집에 간다", async () => {
    Object.assign(build, { app: true, active: true, pending: false });
    await renderYard(22);
    await waitFor(() => expect(screen.getByText("3명")).toBeTruthy());
    expect(screen.queryByRole("button", { name: "포테" })).toBeNull();
  });

  it.each([
    { app: true, active: false, pending: false, title: "단골이 아니면" },
    { app: true, active: true, pending: true, title: "단골인지 확인하기 전에는" },
    { app: false, active: true, pending: false, title: "웹이면" },
  ])("AC-3 $title 무료 마당이라 무료 친구 날의 소바만 만났고 오늘은 친구도 하늘 효과도 없다", async ({ app, active, pending }) => {
    Object.assign(build, { app, active, pending });
    await renderYard();
    // 무료 마당이 다 그려진 뒤(만난 친구는 7일째 소바 하나)에 본다
    await waitFor(() => expect(screen.getByText("1명")).toBeTruthy());
    for (const name of ["소바", "포테", "유즈"]) expect(screen.queryByRole("button", { name })).toBeNull();
    expect(document.querySelector("[data-part='sun-beams']")).toBeNull();
  });

  it("AC-3 입은 옷은 단골 마당에서만 보이고, 단골이 아니면 감춘다", async () => {
    Object.assign(build, { app: true, active: true, pending: false });
    await renderYard(13, { head: "hat" });
    await waitFor(() => expect(screen.getByText("3명")).toBeTruthy());
    expect(screen.getByRole("button", { name: "후미" }).querySelector("[data-item]")?.getAttribute("data-item")).toBe("hat");
    cleanup();
    Object.assign(build, { app: true, active: false, pending: false });
    await renderYard(13, { head: "hat" });
    await waitFor(() => expect(screen.getByText("1명")).toBeTruthy());
    expect(document.querySelector("[data-item]")).toBeNull();
  });

  it("AC-5 고른 마당 테마는 단골 마당에만 내리고, 단골이 아니면 감춘다", async () => {
    Object.assign(build, { app: true, active: true, pending: false });
    await renderYard(13, { yard: "snow" });
    await waitFor(() => expect(screen.getByText("3명")).toBeTruthy());
    expect(document.querySelector("[data-weather]")?.getAttribute("data-weather")).toBe("snow");
    cleanup();
    Object.assign(build, { app: true, active: false, pending: false });
    await renderYard(13, { yard: "snow" });
    await waitFor(() => expect(screen.getByText("1명")).toBeTruthy());
    expect(document.querySelector("[data-weather]")).toBeNull();
  });
});

describe("마당 찍기 입구", () => {
  it("AC-1 단골이 제목 줄의 찍기를 누르면 마당 찍기 창이 열린다", async () => {
    Object.assign(build, { app: true, active: true, pending: false });
    await renderYard();
    const snap = await screen.findByRole("button", { name: "찍기" });
    snap.click();
    expect(await screen.findByRole("dialog", { name: "마당 찍기" })).toBeTruthy();
  });

  it("AC-1 단골이 아니면 찍기는 잠긴 채 보이고 누르면 마당 찍기 대신 결제 화면으로 간다", async () => {
    Object.assign(build, { app: true, active: false, pending: false });
    await renderYard();
    const snap = await screen.findByRole("button", { name: "찍기 단골에게 열려요" });
    expect(snap.hasAttribute("data-locked")).toBe(true);
    snap.click();
    expect(await screen.findByRole("dialog")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "마당 찍기" })).toBeNull();
  });
});
