import { EVENTS } from "@fumineko/analytics";
import { chooseCharacter, createEntry, createSegment, type DomainDeps } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository, type WebRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { NextIntlClientProvider } from "next-intl";
import { MyPage } from "./MyPage";
import { renderMe } from "./testUtils";
import { clockAt } from "@/test/clock";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));
afterEach(cleanup);

let n = 0;
const at = (y: number, m: number, d: number): DomainDeps => ({ now: () => new Date(y, m - 1, d, 21), uuid: () => `50000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const TODAY = new Date(2026, 10, 28, 9);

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

  it.each([
    ["ko", "후미 우표첩", "앱이 나오면 인스타그램으로 공지할게요. 조금만 기다려 주세요!"],
    ["en", messages.en.me.stampBook, messages.en.me.appNews],
    ["ja", messages.ja.me.stampBook, messages.ja.me.appNews],
  ] as const)("AC-1 %s 우표첩 아래에는 신청 버튼과 시트 없이 인스타그램 공지 한 줄만 있다", async (locale, name, news) => {
    renderIn(locale, createMemoryRepository());
    const book = await screen.findByRole("region", { name });
    expect(book.textContent).toContain(news);
    expect(within(book).queryByRole("button")).toBeNull();
    expect(within(book).queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("AC-2 AC-4 창립 우표와 신청 약속 문구, 신청 번역 키, 신청 분석 이벤트가 없다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    expect(book.textContent).not.toMatch(/창립|신청/);
    for (const locale of ["ko", "en", "ja"] as const) expect(Object.keys(messages[locale].me).filter((k) => k.startsWith("appNotice"))).toEqual([]);
    expect(Object.keys(EVENTS)).not.toContain("app_notice_requested");
  });

  it.each([
    ["오늘 봉투가 별로야", [createEntry(at(2026, 11, 28), { mood: 2 })]],
    ["오늘 봉투가 힘들어", [createEntry(at(2026, 11, 28), { mood: 1 })]],
  ])("AC-5 %s면 공지 한 줄을 접고 진열과 무료 한 줄은 남긴다", async (_, entries) => {
    renderMe(createMemoryRepository({ entries }), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    expect(within(book).getByText("다섯 기분 세트")).toBeTruthy();
    expect(within(book).getByText("기록과 답장은 계속 무료예요. 꾸미기와 다시 보기는 앱에서 열려요.")).toBeTruthy();
    expect(book.textContent).not.toMatch(/인스타그램/);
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
