import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DangolOffer } from "@/platform/billing/types";
import { renderWithIntl } from "@/test/renderWithIntl";

vi.mock("@fumineko/contracts/billing", async (original) => ({ ...(await original<object>()), LAUNCH_DATE: "2026-12-10" }));
const LIFETIME: DangolOffer = { plan: "lifetime", priceString: "80,000원", price: 80000, currencyCode: "KRW", trial: false };
vi.mock("@/platform/billing/service", () => ({ billing: { available: true, offers: () => Promise.resolve([LIFETIME]) } }));

import { Paywall } from "./Paywall";

afterEach(cleanup);

async function lifetimeLink(today: string) {
  renderWithIntl(<Paywall today={today} onClose={vi.fn()} onPurchased={vi.fn()} />);
  const dialog = await screen.findByRole("dialog");
  return (await within(dialog).findByRole("button", { name: /평생 단골/ })).textContent;
}

describe("출시 창립가", () => {
  it("AC-10 출시 첫 14일에는 출시 기념 마지막 날을 적는다", async () => {
    expect(await lifetimeLink("2026-12-23")).toBe("평생 단골 80,000원 (한 번 결제, 출시 기념 12월 23일까지)");
  });

  it("AC-10 15일째부터는 출시 기념 말 없이 스토어 가격만 적는다", async () => {
    expect(await lifetimeLink("2026-12-24")).toBe("평생 단골 80,000원 (한 번 결제)");
  });
});
