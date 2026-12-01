import { EVENTS } from "@fumineko/analytics";
import { isFreeStampItem, STAMP_BOOK_SHELF } from "@fumineko/contracts/stampBook";
import { chooseCharacter, createEntry, createSegment, requestAppNotice, type DomainDeps } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository, type WebRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { NextIntlClientProvider } from "next-intl";
import { MyPage } from "./MyPage";
import { STAMP_WISH } from "./StampBookSection";
import { renderMe } from "./testUtils";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));
afterEach(cleanup);

let n = 0;
const at = (y: number, m: number, d: number): DomainDeps => ({ now: () => new Date(y, m - 1, d, 21), uuid: () => `50000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const TODAY = new Date(2026, 10, 28, 9);

function renderTracked(repo: WebRepository, tracked: unknown[][]) {
  const store = createAppStore(repo, clockAt(TODAY), { track: (...args: unknown[]) => tracked.push(args) } as never);
  renderWithIntl(
    <AppStoreProvider store={store}>
      <MyPage />
    </AppStoreProvider>,
  );
}

function renderIn(locale: "ko" | "en" | "ja", repo: WebRepository) {
  render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]} timeZone="Asia/Seoul">
      <AppStoreProvider store={createAppStore(repo, clockAt(TODAY))}>
        <MyPage />
      </AppStoreProvider>
    </NextIntlClientProvider>,
  );
}

describe("후미 탭 머리: 함께한 날", () => {
  it("AC-1 맨 위에 후미 얼굴과 이름, 함께한 날 n일, 처음 만난 날이 보이고, 짝꿍을 골라 두었어도 짝꿍 줄은 없다", async () => {
    const entries = [createEntry(at(2026, 11, 20), { mood: 3 }), createEntry(at(2026, 11, 25), { mood: 4 }), createEntry(at(2026, 11, 26), { mood: 5 })];
    const segments = [createSegment(at(2026, 11, 6), { source: "gift" })];
    renderMe(createMemoryRepository({ entries, segments, profiles: [chooseCharacter(undefined, "yuzu", clockAt(TODAY))] }), TODAY);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("후미");
    const intro = screen.getByRole("region", { name: "후미" });
    expect(within(intro).getByRole("heading", { level: 2 }).textContent).toBe("후미");
    // AC-3 소개 아래 세 칸: 함께한 날, 처음 만난 날, 지금 허리(선물 한 장 5cm)
    const cells = [...intro.querySelectorAll("dl > div")].map((d) => [d.querySelector("dt")?.textContent, d.querySelector("dd")?.textContent]);
    expect(cells).toEqual([
      ["함께한 날", "3일"],
      ["처음 만난 날", "11.6"],
      ["지금 허리", "5cm"],
    ]);
  });

  it("AC-2 연속 일수와 가장 길었던 일수가 화면 어디에도 없다", async () => {
    const entries = [createEntry(at(2026, 11, 26), { mood: 3 }), createEntry(at(2026, 11, 27), { mood: 3 })];
    renderMe(createMemoryRepository({ entries }), TODAY);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("region", { name: "연속 기록" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/연속|가장 길게|다시 시작/);
  });
});

/** 우표첩의 "앱 나오면 알려 주세요"로 출시 알림 시트를 연다 */
async function openNoticeSheet(book: HTMLElement, user = userEvent.setup()) {
  await user.click(within(book).getByRole("button", { name: "앱 나오면 알려 주세요" }));
  return screen.findByRole("dialog", { name: "앱 나오면 알려 주세요" });
}

describe("후미 우표첩", () => {
  it("AC-3 이번 계절 우표만 열려 있고 나머지 넷은 잠겨 있다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    const items = within(book).getAllByRole("list")[0]!.querySelectorAll(":scope > li");
    expect([...items].map((li) => li.textContent)).toEqual(["가을 우표선물", "다섯 기분 세트잠김", "지난 계절 우표잠김", "소인 고르기잠김", "계절 옷잠김"]);
    // 머리 오른쪽은 열린 칸 수다
    expect(within(book).getByText("1 / 5")).toBeTruthy();
    expect([...items].map((li) => li.hasAttribute("data-locked"))).toEqual([false, true, true, true, true]);
  });

  it.each([
    ["ko", "후미 우표첩", "기록과 답장은 계속 무료예요. 꾸미기와 다시 보기는 앱에서 열려요."],
    ["en", messages.en.me.stampBook, messages.en.me.stampBookFree],
    ["ja", messages.ja.me.stampBook, messages.ja.me.stampBookFree],
  ] as const)("AC-1 %s 우표첩에 가격이 없고 가격 자리에 무료 한 줄이 있다", async (locale, name, free) => {
    renderIn(locale, createMemoryRepository());
    const book = await screen.findByRole("region", { name });
    expect(book.textContent).toContain(free);
    expect(book.textContent).not.toMatch(/[₩¥￥$円]|\d[\d,]{2,}/);
  });

  it("AC-2 웹 화면 코드는 가격표를 가져오지 않고 가격 문구 키가 없다", () => {
    const src = join(process.cwd(), "src");
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f));
    const users = files.filter((f) => /STAMP_BOOK_PRICES|priceCurrencyFor/.test(readFileSync(join(src, f), "utf8")));
    expect(users).toEqual([]);
    for (const locale of ["ko", "en", "ja"] as const) expect(Object.keys(messages[locale].me).filter((k) => k.startsWith("stampBookPrice"))).toEqual([]);
  });

  it("AC-3 AC-5 신청 시트에 신청이 약속하는 것이 한 줄로 보인다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const sheet = await openNoticeSheet(await screen.findByRole("region", { name: "후미 우표첩" }));
    expect(within(sheet).getByText("신청하면 앱이 나오는 날 한 번 알려 드리고, 창립 우표를 하나 드려요. 가격도 먼저 알려 드릴게요.")).toBeTruthy();
  });

  it("AC-4 가장 기대하는 것은 잠긴 네 칸 중 하나이고 처음엔 아무것도 골라져 있지 않다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const sheet = await openNoticeSheet(await screen.findByRole("region", { name: "후미 우표첩" }));
    const wish = within(sheet).getByRole("group", { name: "가장 기대하는 것 하나 (건너뛰어도 괜찮아요)" });
    const radios = within(wish).getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-label") ?? r.closest("label")?.textContent)).toEqual(["다섯 기분 세트", "지난 계절 우표", "소인 고르기", "계절 옷"]);
    expect(radios.filter((r) => (r as HTMLInputElement).checked)).toEqual([]);
  });

  it("AC-5 이벤트의 기대하는 것 값은 잠긴 칸과 하나씩 맞는다", () => {
    const locked = STAMP_BOOK_SHELF.filter((item) => !isFreeStampItem(item));
    expect(Object.keys(STAMP_WISH).sort()).toEqual([...locked].sort());
    expect([...Object.values(STAMP_WISH), "none"].sort()).toEqual([...EVENTS.app_notice_requested.wish.values].sort());
  });

  it("AC-4 AC-5 앱 나오면 알려 주세요를 누르면 신청이 저장되어 다시 열어도 신청한 상태이고, 고르지 않았으면 none으로 처음 한 번만 분석에 남는다", async () => {
    const tracked: unknown[][] = [];
    const repo = createMemoryRepository();
    renderTracked(repo, tracked);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    const user = userEvent.setup();
    const sheet = await openNoticeSheet(book, user);
    await user.click(within(sheet).getByRole("button", { name: "신청하기" }));
    expect(await within(book).findByText("신청했어요. 앱이 나오면 알려 드릴게요.")).toBeTruthy();
    // 신청하면 시트가 닫힌다
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(async () => expect((await repo.profiles.getAll())[0]?.appNoticeOn).toBe("2026-11-28"));
    expect(tracked.filter(([name]) => name === "app_notice_requested")).toEqual([["app_notice_requested", { wish: "none" }]]);
    cleanup();
    renderMe(repo, TODAY);
    const again = await screen.findByRole("region", { name: "후미 우표첩" });
    expect(within(again).queryByRole("button", { name: "앱 나오면 알려 주세요" })).toBeNull();
    expect(within(again).getByText("신청했어요. 앱이 나오면 알려 드릴게요.")).toBeTruthy();
  });

  it("AC-5 고른 칸은 이벤트 속성으로만 남고 프로필에는 저장되지 않는다", async () => {
    const tracked: unknown[][] = [];
    const repo = createMemoryRepository();
    renderTracked(repo, tracked);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    const user = userEvent.setup();
    const sheet = await openNoticeSheet(book, user);
    await user.click(within(sheet).getByRole("radio", { name: "소인 고르기" }));
    await user.click(within(sheet).getByRole("button", { name: "신청하기" }));
    await within(book).findByText("신청했어요. 앱이 나오면 알려 드릴게요.");
    expect(tracked.filter(([name]) => name === "app_notice_requested")).toEqual([["app_notice_requested", { wish: "postmarks" }]]);
    const [profile] = await repo.profiles.getAll();
    expect(JSON.stringify(profile)).not.toMatch(/postmarks|wish/);
  });

  it.each([
    ["오늘 봉투가 별로야", [createEntry(at(2026, 11, 28), { mood: 2 })]],
    ["오늘 봉투가 힘들어", [createEntry(at(2026, 11, 28), { mood: 1 })]],
  ])("AC-6 %s면 신청 칸을 접고 진열과 무료 한 줄은 남긴다", async (_, entries) => {
    renderMe(createMemoryRepository({ entries }), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    expect(within(book).getByText("다섯 기분 세트")).toBeTruthy();
    expect(within(book).getByText("기록과 답장은 계속 무료예요. 꾸미기와 다시 보기는 앱에서 열려요.")).toBeTruthy();
    expect(within(book).queryByRole("button")).toBeNull();
    expect(within(book).queryByRole("radio")).toBeNull();
    expect(book.textContent).not.toMatch(/신청/);
  });

  it("AC-6 이미 신청한 사람도 힘든 날에는 신청했어요 한 줄이 보이지 않는다", async () => {
    const profiles = [requestAppNotice(undefined, "2026-11-20", clockAt(TODAY))];
    renderMe(createMemoryRepository({ entries: [createEntry(at(2026, 11, 28), { mood: 1 })], profiles }), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    expect(book.textContent).not.toMatch(/신청/);
  });

  it("AC-5 후미 탭을 열어도 결제 창이나 결제 안내가 먼저 뜨지 않는다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    await screen.findByRole("region", { name: "후미 우표첩" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.textContent).not.toMatch(/결제|구매|구독하기/);
  });

  it("AC-5 우표첩은 받은 답장 칸 바로 옆에 오지 않는다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    const neighbors = [book.previousElementSibling, book.nextElementSibling].map((el) => el?.getAttribute("aria-labelledby"));
    expect(neighbors).not.toContain("me-replies");
  });
});
