import { createEntry, createSegment, currentProfile } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DangolOffer, DangolStatus } from "@/platform/billing/types";
import { NOT_DANGOL } from "@/platform/billing/types";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { YardScreen } from "./YardScreen";

const fake = vi.hoisted(() => ({ app: true, pay: true, status: null as DangolStatus | null, yearlyTrial: true, noOffers: false }));
vi.mock("@/platform/buildTarget", () => ({
  get isAppBuild() {
    return fake.app;
  },
}));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    get available() {
      return fake.pay;
    },
    status: async () => fake.status,
    subscribe: () => () => undefined,
    offers: async (): Promise<DangolOffer[]> => fake.noOffers ? [] : [
      { plan: "yearly", priceString: "39,000원", price: 39000, currencyCode: "KRW", trial: fake.yearlyTrial },
      { plan: "monthly", priceString: "4,900원", price: 4900, currencyCode: "KRW", trial: false },
      { plan: "lifetime", priceString: "99,000원", price: 99000, currencyCode: "KRW", trial: false },
    ],
    purchase: vi.fn(),
    restore: vi.fn(),
  },
}));

const ACTIVE: DangolStatus = { active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: new Date(2027, 11, 14) };
const OFFER_TITLE = "매일 친구가 놀러 오는 마당, 7일 무료로 지내 볼래요?";
/** 시험의 지금(12월 14일 오후 1시). 마당 화면은 저장소 시계가 아니라 실제 시계로 오늘을 정해, 시스템 시각도 이 시각에 둔다 */
const NOW = new Date(2026, 11, 14, 13);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  Object.assign(fake, { app: true, pay: true, status: NOT_DANGOL, yearlyTrial: true, noOffers: false });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** 만난 지 metDay일째 오후 1시에 후미 탭을 연다. 첫 마디가 만난 날이다 */
async function openYard(metDay: number) {
  const now = NOW;
  const met = new Date(2026, 11, 14 - (metDay - 1), 9);
  const repo = createMemoryRepository({ segments: [createSegment({ now: () => met, uuid: () => "70000000-0000-4000-8000-000000000001" }, { source: "gift" })] });
  const store = createAppStore(repo, clockAt(now));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <YardScreen />
    </AppStoreProvider>,
  );
  await screen.findByRole("heading", { name: "후미네 마당" });
  return store;
}

const offerDialog = () => screen.queryByRole("dialog", { name: /매일 친구가 놀러 오는 마당/ });

describe("첫 친구 다음 날의 권유", () => {
  it("AC-7 첫 친구가 온 다음 날(8일째) 앱에서 후미 탭을 열면 결제 화면이 그날 문구로 한 번 열리고, 보였다고 남긴다", async () => {
    const store = await openYard(8);
    const dialog = await screen.findByRole("dialog", { name: OFFER_TITLE });
    expect(dialog.textContent).toContain("어제 소바가 처음 놀러 왔었죠");
    expect(dialog.textContent).toContain("기록은 계속 무료예요. 체험 중에 해지하면 결제되지 않아요.");
    await waitFor(() => expect(currentProfile(store.getState().profiles)?.friendOfferOn).toBe("2026-12-14"));
    await userEvent.click(within(dialog).getByRole("button", { name: "다음에 볼게요" }));
    expect(offerDialog()).toBeNull();
  });

  it("AC-7 한 번 보인 뒤에는 같은 날 다시 열어도 권하지 않는다", async () => {
    const store = await openYard(8);
    await screen.findByRole("dialog", { name: OFFER_TITLE });
    await waitFor(() => expect(currentProfile(store.getState().profiles)?.friendOfferOn).toBe("2026-12-14"));
    cleanup();
    renderWithIntl(
      <AppStoreProvider store={store}>
        <YardScreen />
      </AppStoreProvider>,
    );
    await screen.findByRole("heading", { name: "후미네 마당" });
    await new Promise((r) => setTimeout(r, 50));
    expect(offerDialog()).toBeNull();
  });

  it("AC-7 보였다는 기록을 저장하지 못해도 닫은 창을 다시 열지 않는다", async () => {
    const now = NOW;
    const met = new Date(2026, 11, 7, 9);
    const repo = createMemoryRepository({ segments: [createSegment({ now: () => met, uuid: () => "70000000-0000-4000-8000-000000000001" }, { source: "gift" })] });
    const store = createAppStore(repo, clockAt(now));
    store.setState({ noteFriendOffer: async () => undefined });
    renderWithIntl(
      <AppStoreProvider store={store}>
        <YardScreen />
      </AppStoreProvider>,
    );
    const dialog = await screen.findByRole("dialog", { name: OFFER_TITLE });
    await userEvent.click(within(dialog).getByRole("button", { name: "다음에 볼게요" }));
    await new Promise((r) => setTimeout(r, 50));
    expect(offerDialog()).toBeNull();
  });

  it("AC-3 체험을 이미 쓴 스토어 계정이면 체험 문장 대신 함께 지내 볼래요로 묻는다", async () => {
    fake.yearlyTrial = false;
    await openYard(8);
    const dialog = await screen.findByRole("dialog", { name: "매일 친구가 놀러 오는 마당, 함께 지내 볼래요?" });
    expect(dialog.textContent).not.toContain("체험 중에 해지하면");
  });

  it("AC-3 스토어 상품을 받지 못하면 체험을 약속하지 않는다", async () => {
    fake.noOffers = true;
    await openYard(8);
    expect(await screen.findByRole("dialog", { name: "매일 친구가 놀러 오는 마당, 함께 지내 볼래요?" })).toBeTruthy();
  });

  it("AC-7 힘들어를 고른 날에도 숨기지 않는다", async () => {
    const now = NOW;
    const met = new Date(2026, 11, 7, 9);
    const hard = createEntry({ now: () => now, uuid: () => "70000000-0000-4000-8000-000000000002" }, { mood: 1 });
    const repo = createMemoryRepository({
      entries: [hard],
      segments: [createSegment({ now: () => met, uuid: () => "70000000-0000-4000-8000-000000000001" }, { source: "gift" }), createSegment({ now: () => now, uuid: () => "70000000-0000-4000-8000-000000000003" }, { source: "daily_entry", refId: hard.id, mood: 1 })],
    });
    renderWithIntl(
      <AppStoreProvider store={createAppStore(repo, clockAt(now))}>
        <YardScreen />
      </AppStoreProvider>,
    );
    expect(await screen.findByRole("dialog", { name: OFFER_TITLE })).toBeTruthy();
  });

  it.each([
    { title: "첫 친구가 온 날(7일째)", metDay: 7 },
    { title: "그다음 날을 넘긴 9일째", metDay: 9 },
  ])("AC-7 $title에는 권하지 않는다", async ({ metDay }) => {
    await openYard(metDay);
    await new Promise((r) => setTimeout(r, 50));
    expect(offerDialog()).toBeNull();
  });

  it.each([
    { title: "웹", set: { app: false, pay: false } },
    { title: "결제가 없는 앱", set: { app: true, pay: false } },
    { title: "이미 단골인 사람", set: { status: ACTIVE } },
  ])("AC-7 $title에게는 권하지 않는다", async ({ set }) => {
    Object.assign(fake, set);
    const store = await openYard(8);
    await new Promise((r) => setTimeout(r, 50));
    expect(offerDialog()).toBeNull();
    expect(currentProfile(store.getState().profiles)?.friendOfferOn).toBeUndefined();
  });
});
