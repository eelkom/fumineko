import { LOCALES, messages } from "@fumineko/i18n";
import { cleanup, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DangolOffer } from "@/platform/billing/types";
import { axeViolations } from "@/test/axe";
import { renderWithIntl } from "@/test/renderWithIntl";
import { PlanPanel, type StatusLine } from "./PlanPanel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const YEARLY: DangolOffer = { plan: "yearly", priceString: "39,000원", price: 39000, currencyCode: "KRW", trial: true };
const MONTHLY: DangolOffer = { plan: "monthly", priceString: "4,900원", price: 4900, currencyCode: "KRW", trial: false };
const LIFETIME: DangolOffer = { plan: "lifetime", priceString: "99,000원", price: 99000, currencyCode: "KRW", trial: false };

function panel({ offers = [YEARLY, MONTHLY, LIFETIME], busy = false, line = null, foundingUntil = null, retry = true }: { offers?: DangolOffer[] | null; busy?: boolean; line?: StatusLine; foundingUntil?: string | null; retry?: boolean } = {}) {
  const onBuy = vi.fn();
  const onRetry = vi.fn();
  renderWithIntl(<PlanPanel offers={offers} busy={busy} line={line} foundingUntil={foundingUntil} onBuy={onBuy} onRetry={retry ? onRetry : null} />);
  const region = screen.getByRole("region", { name: "요금제" });
  const cta = () => within(region).getByRole("button", { name: /골라 주세요|시작하기|결제하는 중/ });
  /** 보이는 필수 안내. 고르지 않은 요금제의 안내는 자리만 지킨다 */
  const notes = () => within(region).getAllByText(/자동 갱신돼요/, { ignore: "[aria-hidden='true']" }).map((p) => p.textContent);
  return { region, cta, notes, onBuy, onRetry };
}

describe("결제 칸", () => {
  it("AC-2 연간이 골라진 채 열려 바로 시작할 수 있고, 연간의 필수 안내와 약관 링크가 있다", async () => {
    const { region, cta, notes, onBuy } = panel();
    const plans = within(region).getAllByRole("radio");
    expect(plans.map((p) => p.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    expect(plans[0]!.textContent).toBe("연간7일 무료39,000원7일 무료 체험 뒤 결제1년마다 자동 갱신한 달 3,250원꼴");
    expect(plans[1]!.textContent).toBe("월간4,900원체험 없이 바로 시작매달 자동 갱신");
    expect(cta().textContent).toBe("7일 무료로 시작하기");
    await userEvent.click(cta());
    expect(onBuy).toHaveBeenLastCalledWith("yearly");
    expect(notes()).toEqual(["연간은 7일 무료 체험 뒤 39,000원이 결제되고 1년마다 자동 갱신돼요. 해지는 언제든 App Store 구독 설정에서 할 수 있어요."]);
    expect(within(region).getByRole("link", { name: "이용약관" }).getAttribute("href")).toBe("/ko/terms");
    expect(within(region).getByRole("link", { name: "개인정보처리방침" }).getAttribute("href")).toBe("/ko/privacy");
    expect(await axeViolations(region)).toEqual([]);
  });

  it("#632 AC-10 Android 앱에서는 해지 안내가 Google Play를 말한다", () => {
    vi.stubGlobal("Capacitor", { getPlatform: () => "android" });
    expect(panel().notes()).toEqual(["연간은 7일 무료 체험 뒤 39,000원이 결제되고 1년마다 자동 갱신돼요. 해지는 언제든 Google Play 구독 설정에서 할 수 있어요."]);
  });

  it("AC-1 필수 안내는 세금을 말하지 않는다", () => {
    const { notes } = panel({ offers: [{ ...YEARLY, priceString: "$34.99", price: 34.99, currencyCode: "USD" }] });
    expect(notes()[0]).not.toMatch(/세금|부가세/);
  });

  it.each(LOCALES)("AC-1 결제 화면 문구에 세금이 없다(%s)", (locale) => {
    expect(JSON.stringify(messages[locale].dangol.paywall)).not.toMatch(/세금|부가세|\btax|税/i);
  });

  it("AC-2 월간을 고르면 월간 가격과 월간 안내가 되고, 연간으로 돌아올 수 있다", async () => {
    const { region, cta, notes, onBuy } = panel();
    const [yearly, monthly] = within(region).getAllByRole("radio");
    await userEvent.click(monthly!);
    expect([yearly!, monthly!].map((p) => p.getAttribute("aria-checked"))).toEqual(["false", "true"]);
    expect(cta().textContent).toBe("월간 4,900원으로 시작하기");
    expect(notes()).toEqual(["월간은 4,900원이 바로 결제되고 매달 자동 갱신돼요. 해지는 언제든 App Store 구독 설정에서 할 수 있어요."]);
    await userEvent.click(cta());
    expect(onBuy).toHaveBeenLastCalledWith("monthly");
    await userEvent.click(yearly!);
    expect(cta().textContent).toBe("7일 무료로 시작하기");
  });

  it("AC-2 연간 상품이 없으면 월간이 골라져 있다", () => {
    const { region, cta } = panel({ offers: [MONTHLY, LIFETIME] });
    expect(within(region).getAllByRole("radio").map((p) => p.getAttribute("aria-checked"))).toEqual(["true"]);
    expect(cta().textContent).toBe("월간 4,900원으로 시작하기");
  });

  it("AC-3 체험 자격이 없으면 체험 말을 숨기고 연간 가격으로 바로 시작한다고 알린다", () => {
    const { region, cta, notes } = panel({ offers: [{ ...YEARLY, trial: false }, MONTHLY, LIFETIME] });
    expect(region.textContent).not.toContain("7일 무료");
    expect(cta().textContent).toBe("연간 39,000원으로 시작하기");
    expect(region.textContent).toContain("바로 시작");
    expect(notes()).toEqual(["연간은 39,000원이 바로 결제되고 1년마다 자동 갱신돼요. 이미 무료 체험을 쓴 계정이라 체험 없이 시작해요. 해지는 언제든 App Store 구독 설정에서 할 수 있어요."]);
  });

  it("AC-2 평생 단골 링크는 고르지 않고 바로 한 번 결제한다", async () => {
    const { region, onBuy } = panel();
    await userEvent.click(within(region).getByRole("button", { name: "평생 단골 99,000원 (한 번 결제)" }));
    expect(onBuy).toHaveBeenCalledWith("lifetime");
  });

  it("AC-10 창립가 기간에는 평생 링크에 출시 기념 마지막 날을 적고 줄 그은 정가는 없다", () => {
    const { region } = panel({ offers: [YEARLY, MONTHLY, { ...LIFETIME, priceString: "80,000원", price: 80000 }], foundingUntil: "12월 23일" });
    expect(within(region).getByRole("button", { name: /평생 단골/ }).textContent).toBe("평생 단골 80,000원 (한 번 결제, 출시 기념 12월 23일까지)");
    expect(region.querySelector("s, del")).toBeNull();
  });

  it("AC-4 상태 줄은 실패면 다시 해 보기를 함께 두고, 승인 대기와 복원 결과는 글만 둔다", async () => {
    const failed = panel({ line: "failed" });
    expect(within(failed.region).getByRole("status").textContent).toBe("결제를 마치지 못했어요. 다시 해 볼까요?다시 해 보기");
    await userEvent.click(within(failed.region).getByRole("button", { name: "다시 해 보기" }));
    expect(failed.onRetry).toHaveBeenCalledTimes(1);
    expect(failed.onBuy).not.toHaveBeenCalled();
    cleanup();
    for (const [line, text] of [
      ["pending", "승인을 기다리고 있어요. 승인되면 바로 열려요."],
      ["restored", "단골을 다시 찾았어요. 꾸민 마당도 그대로예요."],
      ["none", "이 Apple 계정에는 복원할 단골 구매가 없어요."],
      [null, ""],
    ] as const) {
      const { region } = panel({ line });
      expect(within(region).getByRole("status").textContent).toBe(text);
      cleanup();
    }
  });

  it("결제하는 동안에는 결제 버튼과 평생 링크를 누를 수 없다", () => {
    const { region, cta } = panel({ busy: true });
    expect(cta().textContent).toBe("결제하는 중");
    expect(cta()).toHaveProperty("disabled", true);
    expect(within(region).getByRole("button", { name: /평생 단골/ })).toHaveProperty("disabled", true);
  });

  it("상품을 받기 전에는 불러오는 중, 받지 못했으면 다시 열어 달라는 말을 요금제 대신 보인다", () => {
    expect(panel({ offers: null }).region.textContent).toContain("요금제를 불러오는 중");
    cleanup();
    const { region } = panel({ offers: [] });
    expect(region.textContent).toContain("지금은 요금제를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.");
    expect(within(region).queryByRole("radio")).toBeNull();
  });
});

describe("특정상거래법 표기 링크", () => {
  it.each([["ko", 0], ["en", 0], ["ja", 1]] as const)("AC-2 %s 결제 칸에 %i개 있다", (locale, count) => {
    renderWithIntl(<PlanPanel offers={[YEARLY]} busy={false} line={null} foundingUntil={null} onBuy={vi.fn()} onRetry={null} />, locale);
    const links = screen.getAllByRole("link").filter((a) => a.getAttribute("href")?.includes("tokushoho"));
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual(count ? [["特定商取引法に基づく表記", "/ja/tokushoho"]] : []);
  });
});
