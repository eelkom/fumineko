import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DangolOffer, DangolStatus, PurchaseOutcome, RestoreOutcome } from "@/platform/billing/types";
import { NOT_DANGOL } from "@/platform/billing/types";
import { axeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/renderWithIntl";

const fake = vi.hoisted(() => ({
  available: true,
  offers: vi.fn<() => Promise<DangolOffer[]>>(),
  purchase: vi.fn<(plan: string) => Promise<{ outcome: PurchaseOutcome; status: DangolStatus }>>(),
  restore: vi.fn<() => Promise<{ outcome: RestoreOutcome; status: DangolStatus }>>(),
}));
vi.mock("@/platform/billing/service", () => ({ billing: fake }));

import { Paywall } from "./Paywall";
import type { Purchased } from "./paywallModel";

const YEARLY: DangolOffer = { plan: "yearly", priceString: "39,000원", price: 39000, currencyCode: "KRW", trial: true };
const MONTHLY: DangolOffer = { plan: "monthly", priceString: "5,900원", price: 5900, currencyCode: "KRW", trial: false };
const LIFETIME: DangolOffer = { plan: "lifetime", priceString: "99,000원", price: 99000, currencyCode: "KRW", trial: false };
const ACTIVE: DangolStatus = { active: true, plan: "yearly", trialEndsAt: new Date(2026, 11, 19, 10), willRenew: true, periodEndsAt: new Date(2026, 11, 19, 10) };

beforeEach(() => {
  fake.offers.mockResolvedValue([YEARLY, MONTHLY, LIFETIME]);
  fake.purchase.mockResolvedValue({ outcome: "purchased", status: ACTIVE });
  fake.restore.mockResolvedValue({ outcome: "none", status: NOT_DANGOL });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

async function openPaywall() {
  const onClose = vi.fn();
  const onPurchased = vi.fn<(done: Purchased) => void>();
  renderWithIntl(<Paywall today="2026-12-13" onClose={onClose} onPurchased={onPurchased} />);
  const dialog = await screen.findByRole("dialog", { name: "단골이 되면 후미네 마당이 북적여요" });
  await within(dialog).findByRole("radiogroup");
  const pick = (i: number) => userEvent.click(within(dialog).getAllByRole("radio")[i]!);
  const start = () => userEvent.click(within(dialog).getByRole("button", { name: /시작하기/ }));
  return { dialog, onClose, onPurchased, pick, start };
}

describe("단골 결제 화면", () => {
  it("AC-2 머리, 대표 무대, 혜택 아홉 가지, 보관 안내를 보인다", async () => {
    const { dialog } = await openPaywall();
    expect(within(dialog).getByRole("img", { name: "친구들이 놀러 온 저녁의 후미네 마당" })).toBeTruthy();
    const titles = within(dialog).getAllByRole("listitem").map((li) => li.querySelector("p")?.textContent);
    expect(titles).toEqual(["친구 셋이 번갈아 놀러 와요", "마당 하늘이 시간마다 바뀌어요", "후미를 꾸며요", "마당 테마", "계절 선물", "이모티콘 20컷", "위젯", "앱 아이콘", "마당 찍기 카드"]);
    expect(dialog.textContent).toContain("체험이 끝나도 입혀 둔 옷과 마당은 단골 상자에 보관돼요.");
    expect(await axeViolations(dialog)).toEqual([]);
  });

  it("AC-2 연간을 사면 산 상품과 상태로 성공을 알린다", async () => {
    const { onPurchased, pick, start } = await openPaywall();
    await pick(0);
    await start();
    expect(fake.purchase).toHaveBeenCalledWith("yearly");
    await vi.waitFor(() => expect(onPurchased).toHaveBeenCalledWith({ status: ACTIVE, offer: YEARLY }));
  });

  it("AC-4 결제를 닫으면 줄이 없고, 실패하면 실패 줄, 다시 해서 승인 대기면 기다린다는 줄을 띄운다", async () => {
    const { dialog, onPurchased, pick, start } = await openPaywall();
    await pick(1);
    fake.purchase.mockResolvedValueOnce({ outcome: "cancelled", status: NOT_DANGOL });
    await start();
    await vi.waitFor(() => expect(fake.purchase).toHaveBeenCalledTimes(1));
    expect(within(dialog).getByRole("status").textContent).toBe("");

    fake.purchase.mockResolvedValueOnce({ outcome: "failed", status: NOT_DANGOL });
    await start();
    await within(dialog).findByText("결제를 마치지 못했어요. 다시 해 볼까요?");
    fake.purchase.mockResolvedValueOnce({ outcome: "pending", status: NOT_DANGOL });
    await userEvent.click(within(dialog).getByRole("button", { name: "다시 해 보기" }));
    expect(fake.purchase).toHaveBeenLastCalledWith("monthly");
    await within(dialog).findByText("승인을 기다리고 있어요. 승인되면 바로 열려요.");
    expect(onPurchased).not.toHaveBeenCalled();
  });

  it("AC-4 평생 결제가 실패하면 다시 해 보기는 고른 칸이 아니라 평생을 다시 산다", async () => {
    const { dialog, pick } = await openPaywall();
    await pick(1);
    fake.purchase.mockResolvedValueOnce({ outcome: "failed", status: NOT_DANGOL });
    await userEvent.click(within(dialog).getByRole("button", { name: /평생 단골/ }));
    await userEvent.click(await within(dialog).findByRole("button", { name: "다시 해 보기" }));
    expect(fake.purchase.mock.calls).toEqual([["lifetime"], ["lifetime"]]);
  });

  it("결제하는 동안에는 닫기, 구매 복원, 다른 결제를 누를 수 없고, 끝나면 다시 누를 수 있다", async () => {
    let finish!: (v: { outcome: PurchaseOutcome; status: DangolStatus }) => void;
    fake.purchase.mockReturnValueOnce(new Promise((r) => (finish = r)));
    const { dialog, pick, start } = await openPaywall();
    await pick(0);
    await start();
    const restore = within(dialog).getByRole("button", { name: "구매 복원" });
    expect(restore).toHaveProperty("disabled", true);
    expect(within(dialog).getByRole("button", { name: "닫기" })).toHaveProperty("disabled", true);
    expect(within(dialog).getByRole("button", { name: "결제하는 중" })).toHaveProperty("disabled", true);
    finish({ outcome: "cancelled", status: NOT_DANGOL });
    await vi.waitFor(() => expect(restore).toHaveProperty("disabled", false));
    expect(fake.purchase).toHaveBeenCalledTimes(1);
  });

  it("AC-4 구매 복원은 없음, 찾음, 실패를 상태 줄로 알린다", async () => {
    const { dialog } = await openPaywall();
    const restore = () => userEvent.click(within(dialog).getByRole("button", { name: "구매 복원" }));
    await restore();
    await within(dialog).findByText("이 Apple 계정에는 복원할 단골 구매가 없어요.");
    fake.restore.mockResolvedValueOnce({ outcome: "restored", status: ACTIVE });
    await restore();
    await within(dialog).findByText("단골을 다시 찾았어요. 꾸민 마당도 그대로예요.");
    fake.restore.mockResolvedValueOnce({ outcome: "failed", status: NOT_DANGOL });
    await restore();
    await within(dialog).findByText("구매 복원을 마치지 못했어요. 잠시 뒤 다시 해 주세요.");
  });

  it("닫기는 onClose를 부른다", async () => {
    const { dialog, onClose } = await openPaywall();
    await userEvent.click(within(dialog).getByRole("button", { name: "닫기" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
