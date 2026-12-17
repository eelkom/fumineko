import { act, cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DangolOffer, DangolStatus } from "@/platform/billing/types";
import { NOT_DANGOL } from "@/platform/billing/types";
import { createMemoryRepository } from "@/platform/storage";
import { renderToday } from "./testUtils";

const fake = vi.hoisted(() => ({ pay: true, status: null as DangolStatus | null, hold: false, notify: (() => undefined) as (status: DangolStatus) => void }));
vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    get available() {
      return fake.pay;
    },
    status: () => (fake.hold ? new Promise(() => undefined) : Promise.resolve(fake.status)),
    subscribe: (onChange: (status: DangolStatus) => void) => {
      fake.notify = onChange;
      return () => undefined;
    },
    offers: async (): Promise<DangolOffer[]> => [
      { plan: "yearly", priceString: "39,000원", price: 39000, currencyCode: "KRW", trial: true },
      { plan: "monthly", priceString: "4,900원", price: 4900, currencyCode: "KRW", trial: false },
      { plan: "lifetime", priceString: "99,000원", price: 99000, currencyCode: "KRW", trial: false },
    ],
    purchase: vi.fn(),
    restore: vi.fn(),
  },
}));

const evening = new Date(2026, 11, 13, 21);
const card = () => screen.queryByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" });

async function sendAndReadReply() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("radio", { name: "좋아" }));
  await user.click(screen.getByRole("button", { name: "후미에게 보내기" }));
  await user.click(await screen.findByRole("button", { name: /답장이 왔어요/ }));
  await user.click(within(await screen.findByRole("dialog", { name: /의 답장$/ })).getByRole("button", { name: "닫기" }));
  return user;
}

beforeEach(() => Object.assign(fake, { pay: true, status: NOT_DANGOL, hold: false }));
afterEach(cleanup);

describe("앱의 첫 답장 뒤 단골 카드", () => {
  it("AC-7 결제할 수 있는 앱에서는 첫 답장 뒤 카드가 오고, 단골 혜택 보기는 결제 화면을 연다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = await sendAndReadReply();
    const shown = await screen.findByRole("complementary", { name: "후미네 마당에 친구가 놀러 와요" });
    await user.click(within(shown).getByRole("button", { name: "단골 혜택 보기" }));
    expect(await screen.findByRole("dialog", { name: "단골이 되면 후미네 마당이 북적여요" })).toBeTruthy();
  });

  it("결제 화면이 열린 채 단골이 되어도 결제 화면이 사라지지 않고, 닫으면 카드도 다시 오지 않는다", async () => {
    renderToday(createMemoryRepository(), evening);
    const user = await sendAndReadReply();
    await user.click(await screen.findByRole("button", { name: "단골 혜택 보기" }));
    const dialog = await screen.findByRole("dialog", { name: "단골이 되면 후미네 마당이 북적여요" });
    act(() => fake.notify({ active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: null }));
    expect(screen.queryByRole("dialog")).toBe(dialog);
    await user.click(within(dialog).getByRole("button", { name: "닫기" }));
    await expect.poll(() => screen.queryByRole("dialog")).toBeNull();
    expect(card()).toBeNull();
  });

  it.each([
    { title: "결제가 없는 앱", set: { pay: false } },
    { title: "단골인지 아직 모르는 사람", set: { hold: true } },
    { title: "이미 단골인 사람", set: { status: { active: true, plan: "lifetime", source: "store", trialEndsAt: null, willRenew: false, periodEndsAt: null } as DangolStatus } },
  ])("AC-7 $title에게는 카드가 오지 않는다", async ({ set }) => {
    Object.assign(fake, set);
    renderToday(createMemoryRepository(), evening);
    await sendAndReadReply();
    await new Promise((r) => setTimeout(r, 50));
    expect(card()).toBeNull();
  });
});
