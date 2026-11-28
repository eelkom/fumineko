import { chooseCharacter, createEntry, createSegment, type DomainDeps } from "@fumineko/domain";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clockAt } from "@/features/today/testUtils";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { renderWithIntl } from "@/test/renderWithIntl";
import { MyPage } from "./MyPage";
import { renderMe } from "./testUtils";

vi.mock("next/navigation", () => ({ usePathname: () => "/ko/app/me" }));
afterEach(cleanup);

let n = 0;
const at = (y: number, m: number, d: number): DomainDeps => ({ now: () => new Date(y, m - 1, d, 21), uuid: () => `50000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const TODAY = new Date(2026, 10, 28, 9);

describe("후미 탭 머리: 함께한 날", () => {
  it("AC-1 맨 위에 후미 얼굴과 이름, 함께한 날 n일, 처음 만난 날, 짝꿍이 보인다", async () => {
    const entries = [createEntry(at(2026, 11, 20), { mood: 3 }), createEntry(at(2026, 11, 25), { mood: 4 }), createEntry(at(2026, 11, 26), { mood: 5 })];
    const segments = [createSegment(at(2026, 11, 6), { source: "gift" })];
    renderMe(createMemoryRepository({ entries, segments, profiles: [chooseCharacter(undefined, "yuzu", clockAt(TODAY))] }), TODAY);
    const head = (await screen.findByRole("heading", { level: 1 })).closest("header")!;
    expect(within(head).getByRole("heading", { level: 1 }).textContent).toBe("후미");
    expect(within(head).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["함께한 날 3일", "처음 만난 날 11월 6일", "짝꿍 유즈"]);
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
  it("AC-3 이번 계절 우표만 열려 있고 나머지 넷은 잠겨 있으며, 평생 연 월 가격이 원화로 적혀 있다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    const items = within(book).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(["가을 우표선물", "다섯 기분 세트잠김", "지난 계절 우표잠김", "소인 고르기잠김", "계절 옷잠김"]);
    expect(items.map((li) => li.hasAttribute("data-locked"))).toEqual([false, true, true, true, true]);
    expect(book.textContent).toContain("평생 ₩39,000");
    expect(book.textContent).toContain("또는 연 ₩19,000, 월 ₩2,900");
  });

  it("AC-4 앱 나오면 알려 주세요를 누르면 신청이 저장되어 다시 열어도 신청한 상태이고, 처음 한 번만 분석에 남는다", async () => {
    const tracked: unknown[][] = [];
    const repo = createMemoryRepository();
    const store = createAppStore(repo, clockAt(TODAY), { track: (...args: unknown[]) => tracked.push(args) } as never);
    renderWithIntl(
      <AppStoreProvider store={store}>
        <MyPage />
      </AppStoreProvider>,
    );
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    await userEvent.setup().click(within(book).getByRole("button", { name: "앱 나오면 알려 주세요" }));
    expect(await within(book).findByText("신청했어요. 앱이 나오면 알려 드릴게요.")).toBeTruthy();
    await waitFor(async () => expect((await repo.profiles.getAll())[0]?.appNoticeOn).toBe("2026-11-28"));
    expect(tracked.filter(([name]) => name === "app_notice_requested")).toEqual([["app_notice_requested", {}]]);
    cleanup();
    renderMe(repo, TODAY);
    const again = await screen.findByRole("region", { name: "후미 우표첩" });
    expect(within(again).queryByRole("button", { name: "앱 나오면 알려 주세요" })).toBeNull();
    expect(within(again).getByText("신청했어요. 앱이 나오면 알려 드릴게요.")).toBeTruthy();
  });

  it("AC-5 후미 탭을 열어도 결제 창이나 결제 안내가 먼저 뜨지 않는다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    await screen.findByRole("region", { name: "후미 우표첩" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.textContent).not.toMatch(/결제|구매|구독하기/);
  });

  it("AC-5 가격이 있는 우표첩은 힘들 때 칸과 받은 답장 칸 바로 옆에 오지 않는다", async () => {
    renderMe(createMemoryRepository(), TODAY);
    const book = await screen.findByRole("region", { name: "후미 우표첩" });
    const neighbors = [book.previousElementSibling, book.nextElementSibling].map((el) => el?.getAttribute("aria-labelledby"));
    expect(neighbors).not.toContain("me-help");
    expect(neighbors).not.toContain("me-replies");
  });
});
