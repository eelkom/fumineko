import { createSegment, emptyYard, markPaid, receiveSeasonGift, updateProfile, wearInYard, type YardState } from "@fumineko/domain";
import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { BoxScreen } from "./BoxScreen";

const build = vi.hoisted(() => ({ active: false }));
vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    available: true,
    status: () => Promise.resolve({ active: build.active, plan: build.active ? "yearly" : null, source: build.active ? "store" : null, trialEndsAt: null, willRenew: build.active, periodEndsAt: null }),
    subscribe: () => () => undefined,
    offers: () => Promise.resolve([]),
  },
}));

afterEach(cleanup);

const NOW = new Date(2026, 11, 14, 13);

function renderBox(yard: YardState) {
  const met = new Date(2026, 11, 1, 9);
  const segments = [createSegment({ now: () => met, uuid: () => "72000000-0000-4000-8000-000000000001" }, { source: "gift" })];
  const store = createAppStore(createMemoryRepository({ segments, profiles: [updateProfile(undefined, { yard }, clockAt(NOW))] }), clockAt(NOW));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <BoxScreen />
    </AppStoreProvider>,
  );
}

/** 체험 때 베레모, 노란 목도리, 눈 오는 마당을 입고 잠옷 고깔과 벚꽃 마당도 골라 봤다 */
const tried = () => {
  let yard = wearInYard(emptyYard(), "head", "nightcap");
  yard = wearInYard(yard, "yard", "blossom");
  yard = wearInYard(yard, "head", "beret");
  yard = wearInYard(yard, "neck", "scarf");
  return receiveSeasonGift(wearInYard(yard, "yard", "snow"), "2026-12-14");
};
const cells = () =>
  within(screen.getByRole("list"))
    .getAllByRole("listitem")
    .map((li) => `${within(li).queryByText("입던 것") ? "입던 것 " : ""}${li.lastElementChild?.textContent}`);

describe("단골 상자", () => {
  it("AC-7 체험이 끝나면 입던 것부터 입던 것 표시와 함께 있고, 계절 선물 안내와 다시 단골 되기 버튼이 있다", async () => {
    build.active = false;
    renderBox(tried());
    expect(await screen.findByRole("heading", { name: "체험 때 고른 옷과 마당을 잘 넣어 뒀어요" })).toBeTruthy();
    expect(cells()).toEqual(["입던 것 빨간 베레모", "입던 것 노란 목도리", "입던 것 눈 오는 마당", "잠옷 고깔", "벚꽃 마당"]);
    expect(screen.getByText("계절 선물은 결제한 단골이라면 해지한 뒤에도 계속 쓸 수 있어요.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "다시 단골 되기" })).toBeTruthy();
  });

  it("AC-8 결제한 단골이 해지하면 받은 계절 선물은 상자에 없는 것까지 지금도 입힐 수 있다고 알린다", async () => {
    build.active = false;
    renderBox(markPaid(tried()));
    expect(await screen.findByRole("heading", { name: "단골이 끝나서 옷과 마당을 잘 넣어 뒀어요" })).toBeTruthy();
    // 방울 모자는 골라 보지 않아 상자에 없지만 받은 선물이라 함께 적는다
    expect(screen.getByText("계절 선물(방울 모자, 노란 목도리, 눈 오는 마당)은 지금도 입힐 수 있어요.")).toBeTruthy();
  });

  it("AC-7 단골이면 고른 것을 보여 주고 꾸미기 화면으로 간다. 넣어 둔 것이 없으면 없다고 알린다", async () => {
    build.active = true;
    renderBox(emptyYard());
    expect(await screen.findByRole("heading", { name: "단골일 때 고른 옷과 마당이에요" })).toBeTruthy();
    expect(screen.getByText("아직 넣어 둔 옷과 마당이 없어요.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "꾸미러 가기" }).getAttribute("href")).toBe("/ko/app/me/decorate");
  });
});
