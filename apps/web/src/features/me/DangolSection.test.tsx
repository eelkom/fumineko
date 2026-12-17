import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DangolStatus, RestoreOutcome } from "@/platform/billing/types";
import { emptyYard, updateProfile, wearInYard, type YardState } from "@fumineko/domain";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { DangolSection } from "./DangolSection";

const NOW = new Date(2026, 11, 14, 13);
/** 저장소와 함께 그린다. yard를 주면 그 마당 상태의 프로필이 있다 */
function renderSection(yard?: YardState) {
  const repo = createMemoryRepository(yard ? { profiles: [updateProfile(undefined, { yard }, clockAt(NOW))] } : {});
  return renderWithIntl(
    <AppStoreProvider store={createAppStore(repo, clockAt(NOW))}>
      <DangolSection />
    </AppStoreProvider>,
  );
}

const FREE: DangolStatus = { active: false, plan: null, source: null, trialEndsAt: null, willRenew: false, periodEndsAt: null };
const store = vi.hoisted(() => ({
  available: true,
  status: null as unknown as DangolStatus,
  /** 참이면 스토어가 아직 답하지 않는다 */
  waiting: false,
  restore: { outcome: "none" as RestoreOutcome, status: null as unknown as DangolStatus },
  listeners: new Set<(s: DangolStatus) => void>(),
}));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    get available() {
      return store.available;
    },
    get manageUrl() {
      return store.available ? "https://apps.apple.com/account/subscriptions" : null;
    },
    status: () => (store.waiting ? new Promise(() => undefined) : Promise.resolve(store.status)),
    restore: vi.fn(async () => store.restore),
    subscribe: (l: (s: DangolStatus) => void) => {
      store.listeners.add(l);
      return () => store.listeners.delete(l);
    },
  },
}));
const icon = vi.hoisted(() => ({ available: false }));
vi.mock("@/platform/appIcon/appIconBridge", () => ({
  appIconBridge: {
    get available() {
      return icon.available;
    },
    current: async () => "night",
    set: async () => undefined,
  },
}));
vi.mock("@/entities/dangol/DangolDoor", () => ({ DangolDoor: () => <div role="dialog" aria-label="단골 결제 화면" /> }));

beforeEach(() => {
  store.available = true;
  store.status = FREE;
  store.waiting = false;
  store.restore = { outcome: "none", status: FREE };
  store.listeners.clear();
  icon.available = false;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const section = () => screen.findByRole("region", { name: "단골" });
/** 줄마다 [이름과 값, 링크면 주소] */
const rows = (root: HTMLElement) => within(root).getAllByRole("listitem").map((li) => [li.textContent?.replace(/\s+/g, " ").trim(), li.querySelector("a")?.getAttribute("href") ?? null]);

describe("설정의 단골 묶음", () => {
  it("AC-8 무료면 단골 행이 무료로 쓰는 중이고 누르면 단골 결제 화면이 열린다. 구매 복원이 있다(Figma 256:24507)", async () => {
    renderSection();
    const root = await section();
    await within(root).findByText("무료로 쓰는 중");
    expect(rows(root)).toEqual([
      ["단골 무료로 쓰는 중", null],
      ["구매 복원", null],
    ]);
    await userEvent.click(within(root).getByRole("button", { name: /단골/ }));
    expect(screen.getByRole("dialog", { name: "단골 결제 화면" })).toBeTruthy();
  });

  it("AC-8 구독 단골이면 요금제와 갱신일, App Store 구독 관리, 구매 복원이다(Figma 256:24549)", async () => {
    store.status = { active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: new Date(2027, 11, 19, 10) };
    renderSection();
    const root = await section();
    await within(root).findByText("연간, 2027년 12월 19일 갱신");
    expect(rows(root)).toEqual([
      ["단골 연간, 2027년 12월 19일 갱신", "https://apps.apple.com/account/subscriptions"],
      ["구독 관리 App Store", "https://apps.apple.com/account/subscriptions"],
      ["구매 복원", null],
    ]);
  });

  it("AC-8 해지한 구독은 끝나는 날을, 평생은 평생을 보이고 평생에는 구독 관리가 없다", async () => {
    store.status = { active: true, plan: "monthly", source: "store", trialEndsAt: null, willRenew: false, periodEndsAt: new Date(2027, 0, 5, 10) };
    renderSection();
    await within(await section()).findByText("월간, 2027년 1월 5일 끝");
    cleanup();
    store.status = { active: true, plan: "lifetime", source: "store", trialEndsAt: null, willRenew: false, periodEndsAt: null };
    renderSection();
    const root = await section();
    await within(root).findByText("평생");
    expect(rows(root)).toEqual([
      ["단골 평생", null],
      ["구매 복원", null],
    ]);
  });

  it("#632 AC-9 계정 기록으로 열린 구독은 요금제 이름만 보이고, 날짜도 구독 관리도 없다", async () => {
    store.status = { active: true, plan: "yearly", source: "account", trialEndsAt: null, willRenew: null, periodEndsAt: new Date(2027, 11, 20, 10) };
    renderSection();
    const root = await section();
    await within(root).findByText("연간");
    expect(rows(root)).toEqual([
      ["단골 연간", null],
      ["구매 복원", null],
    ]);
  });

  it("#632 AC-9 AC-10 로그인하지 않은 Android 구독은 요금제 이름만 보이고 Google Play 구독 관리로 간다", async () => {
    vi.stubGlobal("Capacitor", { getPlatform: () => "android" });
    store.status = { active: true, plan: "monthly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: null };
    store.restore = { outcome: "none", status: store.status };
    renderSection();
    const root = await section();
    await within(root).findByText("월간");
    expect(rows(root).map(([name]) => name)).toEqual(["단골 월간", "구독 관리 Google Play", "구매 복원"]);
    await userEvent.click(within(root).getByRole("button", { name: "구매 복원" }));
    expect((await within(root).findByRole("status")).textContent).toBe("이 Google Play 계정에는 복원할 단골 구매가 없어요.");
  });

  it.each([
    { outcome: "restored" as const, text: "단골을 다시 찾았어요. 꾸민 마당도 그대로예요." },
    { outcome: "none" as const, text: "이 Apple 계정에는 복원할 단골 구매가 없어요." },
    { outcome: "failed" as const, text: "구매 복원을 마치지 못했어요. 잠시 뒤 다시 해 주세요." },
  ])("AC-4 구매 복원 결과($outcome)를 묶음 아래 한 줄로 알린다", async ({ outcome, text }) => {
    const found: DangolStatus = { active: true, plan: "lifetime", source: "store", trialEndsAt: null, willRenew: false, periodEndsAt: null };
    store.restore = { outcome, status: outcome === "restored" ? found : FREE };
    renderSection();
    const root = await section();
    await userEvent.click(within(root).getByRole("button", { name: "구매 복원" }));
    expect((await within(root).findByRole("status")).textContent).toBe(text);
    if (outcome === "restored") expect(within(root).getByText("평생")).toBeTruthy();
  });

  it("AC-8 단골 상태가 바뀌면(체험 끝, 해지) 행이 바로 바뀐다", async () => {
    store.status = { active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: new Date(2027, 11, 19, 10) };
    renderSection();
    const root = await section();
    await within(root).findByText("연간, 2027년 12월 19일 갱신");
    store.listeners.forEach((l) => l(FREE));
    await within(root).findByText("무료로 쓰는 중");
  });

  it("AC-8 결제 화면이 열린 채 단골이 되어도(승인 대기 뒤 승인) 결제 화면은 닫히지 않고 행만 바뀐다", async () => {
    renderSection();
    const root = await section();
    await userEvent.click(await within(root).findByRole("button", { name: /단골/ }));
    store.listeners.forEach((l) => l({ active: true, plan: "lifetime", source: "store", trialEndsAt: null, willRenew: false, periodEndsAt: null }));
    await within(root).findByText("평생");
    expect(screen.getByRole("dialog", { name: "단골 결제 화면" })).toBeTruthy();
  });

  it("AC-8 상태를 받기 전에는 단골 행을 누를 수 없어 단골이 결제 화면으로 잘못 가지 않는다", async () => {
    store.waiting = true;
    renderSection();
    const root = await section();
    expect(within(root).queryByRole("button", { name: /^단골/ })).toBeNull();
    expect(within(root).queryByRole("link")).toBeNull();
    expect(rows(root)).toEqual([
      ["단골", null],
      ["구매 복원", null],
    ]);
  });

  it("AC-4 구독 단골이 복원하다 실패하면 단골 행은 그대로이고 실패 줄만 나온다", async () => {
    const yearly: DangolStatus = { active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: new Date(2027, 11, 19, 10) };
    store.status = yearly;
    store.restore = { outcome: "failed", status: FREE };
    renderSection();
    const root = await section();
    await within(root).findByText("연간, 2027년 12월 19일 갱신");
    await userEvent.click(within(root).getByRole("button", { name: "구매 복원" }));
    expect((await within(root).findByRole("status")).textContent).toBe("구매 복원을 마치지 못했어요. 잠시 뒤 다시 해 주세요.");
    expect(within(root).getByText("연간, 2027년 12월 19일 갱신")).toBeTruthy();
    expect(within(root).getByRole("link", { name: /구독 관리/ })).toBeTruthy();
  });

  it("결제할 수 없는 빌드(웹)에는 단골 묶음이 없다", () => {
    store.available = false;
    renderSection();
    expect(screen.queryByRole("region", { name: "단골" })).toBeNull();
  });

  it("AC-7 단골 상자에 넣어 둔 것이 있으면 구매 복원 위에 단골 상자 행이 있고 단골 상자로 간다", async () => {
    renderSection(wearInYard(emptyYard(), "head", "beret"));
    const root = await section();
    await within(root).findByText("단골 상자");
    expect(rows(root)).toEqual([
      ["단골 무료로 쓰는 중", null],
      ["단골 상자", "/ko/app/me/decorate/box"],
      ["구매 복원", null],
    ]);
  });

  it("AC-7 단골이어도 넣어 둔 것이 있으면 단골 상자 행이 있다(Figma 256:24549)", async () => {
    store.status = { active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: new Date(2027, 11, 19, 10) };
    renderSection(wearInYard(emptyYard(), "head", "beret"));
    const root = await section();
    await within(root).findByText("단골 상자");
    expect(rows(root).map(([name]) => name)).toEqual(["단골 연간, 2027년 12월 19일 갱신", "구독 관리 App Store", "단골 상자", "구매 복원"]);
  });

  it("아이콘을 바꿀 수 있는 기기면 단골 상자와 구매 복원 앞에 앱 아이콘 행이 지금 아이콘 이름과 함께 있고 앱 아이콘 화면으로 간다", async () => {
    icon.available = true;
    renderSection(wearInYard(emptyYard(), "head", "beret"));
    const root = await section();
    await within(root).findByText("밤");
    expect(rows(root)).toEqual([
      ["단골 무료로 쓰는 중", null],
      ["앱 아이콘 밤", "/ko/app/me/settings/icon"],
      ["단골 상자", "/ko/app/me/decorate/box"],
      ["구매 복원", null],
    ]);
  });
});
