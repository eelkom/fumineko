import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DangolOffer, DangolStatus } from "@/platform/billing/types";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { fakeSync } from "@/test/fakeSync";
import { renderWithIntl } from "@/test/renderWithIntl";

const nav = vi.hoisted(() => ({ pathname: "/ko/app", push: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname, useRouter: () => ({ push: nav.push }) }));
const fake = vi.hoisted(() => ({ available: true, offers: () => Promise.resolve([]) }));
vi.mock("@/platform/billing/service", () => ({ billing: fake }));

import { DangolDoor } from "./DangolDoor";
import { Welcome } from "./Welcome";

afterEach(() => {
  cleanup();
  nav.push.mockClear();
  nav.pathname = "/ko/app";
});

const YEARLY: DangolOffer = { plan: "yearly", priceString: "39,000원", price: 39000, currencyCode: "KRW", trial: true };
const LIFETIME: DangolOffer = { plan: "lifetime", priceString: "99,000원", price: 99000, currencyCode: "KRW", trial: false };
const TRIAL: DangolStatus = { active: true, plan: "yearly", source: "store", trialEndsAt: new Date(2026, 11, 19, 10), willRenew: true, periodEndsAt: new Date(2026, 11, 19, 10) };

function wrap(ui: React.ReactNode, signedIn = false) {
  const repo = createMemoryRepository();
  const store = createAppStore(repo, clockAt(new Date(2026, 11, 13, 13)));
  const { sync } = fakeSync(store, repo, null);
  if (signedIn) sync.setState({ status: "synced", signedIn: true });
  renderWithIntl(
    <AppStoreProvider store={store} sync={sync}>
      {ui}
    </AppStoreProvider>,
  );
}

describe("단골이 되었어요 창", () => {
  it("AC-5 체험이면 무료 날 수, 결제되는 날과 가격을 말하고, 로그인 전이면 로그인 줄과 로그인하기를 더한다", async () => {
    const onClose = vi.fn();
    wrap(<Welcome done={{ status: TRIAL, offer: YEARLY }} onClose={onClose} />);
    const dialog = await screen.findByRole("dialog", { name: "단골이 되었어요" });
    expect(dialog.textContent).toContain("오늘부터 7일 동안 무료로 지내 봐요. 12월 19일에 39,000원이 결제돼요. 체험 중에 해지하면 결제되지 않아요.");
    expect(dialog.textContent).toContain("로그인해 두면 폰을 바꿔도 꾸민 마당이 그대로예요.");
    expect(within(dialog).getByRole("button", { name: "로그인하기" })).toBeTruthy();
    await userEvent.click(within(dialog).getByRole("button", { name: "마당으로 가기" }));
    expect(onClose).toHaveBeenCalled();
    expect(nav.push).toHaveBeenCalledExactlyOnceWith("/ko/app/me");
  });

  it("AC-5 이미 마당에 있으면 마당으로 가기는 창만 닫는다", async () => {
    nav.pathname = "/ko/app/me/";
    const onClose = vi.fn();
    wrap(<Welcome done={{ status: TRIAL, offer: YEARLY }} onClose={onClose} />);
    await userEvent.click(await screen.findByRole("button", { name: "마당으로 가기" }));
    expect(onClose).toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("AC-5 로그인했으면 로그인 줄 없이 마당으로 가기만 있고, 평생은 다시 결제하지 않는다고 말한다", async () => {
    wrap(<Welcome done={{ status: { ...TRIAL, plan: "lifetime", trialEndsAt: null, willRenew: false, periodEndsAt: null }, offer: LIFETIME }} onClose={vi.fn()} />, true);
    const dialog = await screen.findByRole("dialog", { name: "단골이 되었어요" });
    expect(dialog.textContent).toContain("오늘부터 평생 단골이에요. 다시 결제하지 않아요.");
    expect(dialog.textContent).not.toContain("로그인해 두면");
    expect(within(dialog).queryByRole("button", { name: "로그인하기" })).toBeNull();
  });
});

describe("단골 창 고르기", () => {
  it("AC-7 결제가 없으면 단골은 앱에서 열려요 시트를, 있으면 결제 화면을 연다", async () => {
    fake.available = false;
    wrap(<DangolDoor onClose={vi.fn()} />);
    await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" });
    cleanup();
    fake.available = true;
    wrap(<DangolDoor onClose={vi.fn()} />);
    await screen.findByRole("dialog", { name: "단골이 되면 후미네 마당이 북적여요" });
  });
});
