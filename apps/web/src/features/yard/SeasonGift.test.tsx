import { createSegment, currentProfile } from "@fumineko/domain";
import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { SeasonGift } from "./SeasonGift";

afterEach(cleanup);

function renderGift(store: ReturnType<typeof createAppStore>, props: { regular: boolean; paid: boolean; today: string }) {
  return renderWithIntl(
    <AppStoreProvider store={store}>
      <SeasonGift {...props} />
    </AppStoreProvider>,
  );
}
const storeAt = (now: Date) => {
  const met = new Date(2026, 11, 1, 9);
  const segments = [createSegment({ now: () => met, uuid: () => "72000000-0000-4000-8000-000000000001" }, { source: "gift" })];
  return createAppStore(createMemoryRepository({ segments }), clockAt(now));
};

describe("계절 선물", () => {
  it("AC-8 단골이 겨울에 마당을 열면 겨울 선물을 받고 한 번 알린다. 입혀 보기는 꾸미기 화면으로 간다", async () => {
    const store = storeAt(new Date(2026, 11, 14, 13));
    const view = renderGift(store, { regular: true, paid: true, today: "2026-12-14" });
    const sheet = await screen.findByRole("dialog", { name: "겨울 선물이 도착했어요" });
    expect(sheet.textContent).toContain("방울 모자, 노란 목도리, 눈 오는 마당");
    expect(sheet.textContent).toContain("결제한 단골이라면 해지한 뒤에도 계속 쓸 수 있어요");
    // 무대는 방울 모자만 입고 목도리는 감춘다(Figma 252:9621)
    expect([...sheet.querySelectorAll("[data-wear]")].map((el) => el.getAttribute("data-wear"))).toEqual(["hat"]);
    expect(screen.getByRole("link", { name: "입혀 보기" }).getAttribute("href")).toBe("/ko/app/me/decorate");
    await waitFor(() => expect(currentProfile(store.getState().profiles)?.yard).toMatchObject({ gifts: ["winter-2026"], giftSeen: "winter-2026", paid: true }));
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    view.unmount();
    renderGift(store, { regular: true, paid: true, today: "2026-12-15" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-8 체험 중인 단골은 선물을 받지만 결제한 적은 남기지 않고, 단골이 아니거나 선물 계절이 아니면 받지 않는다", async () => {
    const trial = storeAt(new Date(2026, 11, 14, 13));
    renderGift(trial, { regular: true, paid: false, today: "2026-12-14" });
    await screen.findByRole("dialog", { name: "겨울 선물이 도착했어요" });
    expect(currentProfile(trial.getState().profiles)?.yard?.paid).toBeUndefined();
    cleanup();
    // 받은 뒤 알리기 전에 단골이 끝났으면 알리지 않는다
    const ended = storeAt(new Date(2026, 11, 14, 13));
    const first = renderGift(ended, { regular: true, paid: false, today: "2026-12-14" });
    await screen.findByRole("dialog");
    first.unmount();
    await ended.getState().seeSeasonGift("");
    renderGift(ended, { regular: false, paid: false, today: "2026-12-14" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
    cleanup();
    const free = storeAt(new Date(2026, 11, 14, 13));
    renderGift(free, { regular: false, paid: false, today: "2026-12-14" });
    const spring = storeAt(new Date(2027, 3, 2, 13));
    renderGift(spring, { regular: true, paid: true, today: "2027-04-02" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(currentProfile(free.getState().profiles)?.yard?.gifts).toBeUndefined();
    await waitFor(() => expect(currentProfile(spring.getState().profiles)?.yard?.paid).toBe(true));
    expect(currentProfile(spring.getState().profiles)?.yard?.gifts).toBeUndefined();
  });

  it("AC-8 알렸다는 기록을 저장하지 못해도 이 화면에서는 시트를 다시 열지 않는다", async () => {
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clockAt(new Date(2026, 11, 14, 13)));
    await store.getState().init();
    await store.getState().keepSeasonGift(true);
    repo.write = () => Promise.reject(new Error("disk full"));
    renderGift(store, { regular: true, paid: true, today: "2026-12-14" });
    await screen.findByRole("dialog", { name: "겨울 선물이 도착했어요" });
    await userEvent.click(screen.getByRole("button", { name: "닫기" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(currentProfile(store.getState().profiles)?.yard?.giftSeen).toBeUndefined();
  });
});

