import { cleanup, fireEvent, screen, within } from "@testing-library/react";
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
const MONTHLY: DangolOffer = { plan: "monthly", priceString: "4,900원", price: 4900, currencyCode: "KRW", trial: false };
const LIFETIME: DangolOffer = { plan: "lifetime", priceString: "99,000원", price: 99000, currencyCode: "KRW", trial: false };
const ACTIVE: DangolStatus = { active: true, plan: "yearly", source: "store", trialEndsAt: new Date(2026, 11, 19, 10), willRenew: true, periodEndsAt: new Date(2026, 11, 19, 10) };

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

  describe("AC-5 내려간 뒤 닫힌다", () => {
    it("결제가 끝나고 내려가는 동안에는 다시 살 수 없다", async () => {
      const { dialog, start } = await openPaywall();
      const land = slide(dialog);
      fake.purchase.mockResolvedValueOnce({ outcome: "purchased", status: ACTIVE });
      await start();
      await vi.waitFor(() => expect(dialog.hasAttribute("data-closing")).toBe(true));
      expect(within(dialog).getByRole("button", { name: "결제하는 중" })).toHaveProperty("disabled", true);
      land();
    });

    /** 화면 전환 하나가 도는 것처럼 꾸민다. land를 부르면 다 내려간 것이다 */
    function slide(dialog: HTMLElement) {
      let land!: () => void;
      const finished = new Promise<void>((r) => (land = r));
      dialog.getAnimations = () => [{ finished, effect: { getComputedTiming: () => ({ endTime: 200 }) } }] as unknown as Animation[];
      return () => land();
    }

    it("닫기를 누르면 내려가는 동안 남아 있다가 다 내려간 뒤 onClose를 한 번 부른다", async () => {
      const { dialog, onClose } = await openPaywall();
      const land = slide(dialog);
      const close = within(dialog).getByRole("button", { name: "닫기" });
      await userEvent.click(close);
      await userEvent.click(close);
      expect([dialog.hasAttribute("data-closing"), onClose.mock.calls.length]).toEqual([true, 0]);
      land();
      await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    it("Esc도 바로 닫지 않고 내려간 뒤 닫고, 결제하는 동안에는 닫히지 않는다", async () => {
      const { dialog, onClose, start } = await openPaywall();
      const cancel = new Event("cancel", { cancelable: true });
      fake.purchase.mockReturnValueOnce(new Promise(() => {}));
      const land = slide(dialog);
      fireEvent(dialog, cancel);
      expect([cancel.defaultPrevented, dialog.hasAttribute("data-closing"), onClose.mock.calls.length]).toEqual([true, true, 0]);
      land();
      await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      dialog.removeAttribute("data-closing");
      await start();
      fireEvent(dialog, new Event("cancel", { cancelable: true }));
      expect(dialog.hasAttribute("data-closing")).toBe(false);
    });

    it("결제를 마치면 내려간 뒤 성공을 알린다", async () => {
      const { dialog, onPurchased, start } = await openPaywall();
      const land = slide(dialog);
      await start();
      await vi.waitFor(() => expect(dialog.hasAttribute("data-closing")).toBe(true));
      expect(onPurchased).not.toHaveBeenCalled();
      land();
      await vi.waitFor(() => expect(onPurchased).toHaveBeenCalledWith({ status: ACTIVE, offer: YEARLY }));
    });
  });

  it("AC-1 혜택 그림에 Figma의 글자를 고른 언어로 얹고, 화면 읽기에는 읽히지 않는다", async () => {
    const art = (title: string) => {
      const svg = screen.getByText(title).closest("li")!.querySelector("svg")!;
      expect(svg.getAttribute("aria-hidden")).toBe("true");
      return [...svg.querySelectorAll("text")].map((e) => e.textContent);
    };
    await openPaywall();
    expect(art("마당 하늘이 시간마다 바뀌어요")).toEqual(["꾸벅"]);
    expect(art("후미를 꾸며요")).toEqual(["방울 모자", "겨울", "노란 목도리", "겨울", "초록 목도리", "겨울", "빨간 베레모", "가을", "잠옷 고깔", "언제나", "벚꽃 핀", "봄", "리본", "언제나"]);
    expect(art("위젯")).toEqual(["이번 주", "7일 중 5일 보냈어요", "수", "2", "목", "3", "금", "4", "토", "5", "일", "6", "월", "7", "화", "8"]);
    expect(art("이모티콘 20컷")).toEqual(["최고야!", "같이 놀자", "잘 자", "좋아해"]);
    expect(art("계절 선물")).toEqual(["결제한 단골이라면 해지한 뒤에도 계속 쓸 수 있어요"]);
    expect(art("마당 찍기 카드")).toEqual(["후미냥", "후미 우체국", "2026.12.11", "포테가 놀러 와서", "하루가 짧았다.", "후미네 마당", "후미냥"]);
    cleanup();
    renderWithIntl(<Paywall today="2026-12-13" onClose={vi.fn()} onPurchased={vi.fn()} />, "ja");
    await screen.findByRole("radiogroup");
    expect(art("ウィジェット").slice(2, 6)).toEqual(["水", "2", "木", "3"]);
    expect(art("ふみをおしゃれに").join("")).not.toMatch(/[가-힣]/);
  });

  it("AC-6 대표 무대와 혜택 그림을 늦게 불러오지 않는다", async () => {
    const { dialog } = await openPaywall();
    expect([...dialog.querySelectorAll("img")].filter((img) => img.getAttribute("loading") === "lazy")).toEqual([]);
  });
});
