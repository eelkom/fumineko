import { createEntry, createSegment, emptyYard, updateProfile, type DomainDeps, type YardState } from "@fumineko/domain";
import { messages } from "@fumineko/i18n";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { markReplyOpened } from "@/entities/day/replyOpened";
import { NEWS_OPENED_KEY } from "@/entities/newsAlert/newsAlert";
import { recall } from "@/platform/deviceMemory";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { YardScreen } from "./YardScreen";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

let n = 0;
const at = (y: number, m: number, d: number, h = 21): DomainDeps => ({ now: () => new Date(y, m - 1, d, h), uuid: () => `70000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });
const FIRST = createSegment(at(2026, 12, 1, 9), { source: "gift" });

const renderStore = (store: ReturnType<typeof createAppStore>) =>
  renderWithIntl(
    <AppStoreProvider store={store}>
      <YardScreen />
    </AppStoreProvider>,
  );

/** 처음 만난 날이 12월 1일인 사람이 now에 마당을 연다. yard를 주면 그 상태로 저장돼 있다 */
async function renderYard(now: Date, { yard, sent = [] }: { yard?: YardState; sent?: number[] } = {}) {
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true });
  vi.setSystemTime(now);
  const entries = sent.map((d) => createEntry(at(2026, 12, d), { mood: 4 }));
  const profiles = yard ? [updateProfile(undefined, { yard }, clockAt(now))] : [];
  const repo = createMemoryRepository({ segments: [FIRST], entries, profiles });
  const store = createAppStore(repo, clockAt(now));
  renderStore(store);
  await screen.findByRole("heading", { name: "후미네 마당" });
  return { repo, store };
}

const numbers = () => [...document.querySelectorAll("dl > div")].map((d) => [d.querySelector("dt")?.textContent, d.querySelector("dd")?.textContent]);

describe("후미네 마당 화면", () => {
  it("AC-1 숫자 셋, 마당 이름과 시각, 무대, 아이콘 셋, 마음, 지금 후미는, 오늘 후미네가 차례로 온다", async () => {
    await renderYard(new Date(2026, 12 - 1, 9, 13, 30), { sent: [1, 2, 3, 4, 5] });
    expect(numbers()).toEqual([
      ["만난 지", "9일"],
      ["허리", expect.stringMatching(/cm$/)],
      ["만난 친구", "1명"],
    ]);
    expect(screen.getByText("낮 1:30")).toBeTruthy();
    const order = ["후미네 마당", "쓰다듬기", "후미 마음", "지금 후미는", "오늘 후미네"].map((text) => screen.getAllByText(text)[0]!);
    for (let i = 1; i < order.length; i++) expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("region", { name: "후미네 마당 무대" })).toBeTruthy();
  });

  it("AC-3 AC-5 사흘 비우고 돌아오면 반가워하기 전 말, 서운한 마음, 쌓인 일과 편지를 보이고, 쓰다듬으면 반긴다", async () => {
    const { repo } = await renderYard(new Date(2026, 12 - 1, 9, 13, 30), { yard: { ...emptyYard(), lastOpenedOn: "2026-12-05", cells: 2 }, sent: [1, 2, 3, 4, 5] });
    expect(await screen.findByText("오랜만이네.")).toBeTruthy();
    expect(screen.getByText("후미가 조금 서운했대요")).toBeTruthy();
    expect(screen.getByRole("img", { name: "후미 마음 1단계. 다섯 칸 가운데 1칸이 찼고 1칸이 흐려졌어요" })).toBeTruthy();
    const rows = within(screen.getByRole("region", { name: "오늘 후미네" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows).toEqual(["어제까지사흘 동안 쉼 우표를 붙여 뒀어요", "그저께소바가 처음 놀러 왔다 갔대요", "지금우체통에 후미 편지가 3통 있어요"]);
    // AC-2 비운 흔적이 있는 낮에는 가운데가 낙엽 쓸기다
    expect(screen.getByRole("button", { name: "낙엽 쓸기" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "쓰다듬기" }));
    // 골골하는 동안은 말풍선을 거두고, 끝나면 반긴다
    expect(await screen.findByText("골골")).toBeTruthy();
    expect(await screen.findByText("왔구나. 반가워.", {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByText("다시 물들었어요")).toBeTruthy();
    await waitFor(async () => expect((await repo.profiles.getAll())[0]?.yard?.sulky).toBeUndefined());
  });

  it("AC-2 밤에는 불을 끌 수 있고, 끄면 후미가 잠들고 후미네 집 창만 꺼진다", async () => {
    await renderYard(new Date(2026, 12 - 1, 9, 22, 40), { yard: { ...emptyYard(), lastOpenedOn: "2026-12-09" }, sent: [9] });
    await userEvent.click(screen.getByRole("button", { name: "불 끄기" }));
    expect(await screen.findByText("잘 자, 내일 봐")).toBeTruthy();
    expect(screen.getByText("불 끄고 쿨쿨 자는 중")).toBeTruthy();
    expect(screen.getByRole("button", { name: "불 끄기" }).getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector("[data-part='home-window']")?.getAttribute("data-window")).toBe("dark");
  });

  it("AC-4 쓰다듬기 아이콘을 누르면 무대의 후미가 문지른 것처럼 골골하고, 불을 끄고 자는 동안에는 뒤척이기만 한다", async () => {
    const fumi = () => screen.getByRole("button", { name: "후미" });
    await renderYard(new Date(2026, 12 - 1, 9, 13), { yard: { ...emptyYard(), lastOpenedOn: "2026-12-09" } });
    await userEvent.click(screen.getByRole("button", { name: "쓰다듬기" }));
    expect([fumi().getAttribute("data-face"), fumi().hasAttribute("data-purr")]).toEqual(["good", true]);
    expect(screen.getByText("골골")).toBeTruthy();
    cleanup();
    await renderYard(new Date(2026, 12 - 1, 9, 22, 40), { yard: { ...emptyYard(), lastOpenedOn: "2026-12-09" } });
    await userEvent.click(screen.getByRole("button", { name: "불 끄기" }));
    await waitFor(() => expect(fumi().getAttribute("data-pose")).toBe("sleep"));
    await userEvent.click(screen.getByRole("button", { name: "쓰다듬기" }));
    expect([fumi().getAttribute("data-face"), fumi().hasAttribute("data-purr"), fumi().hasAttribute("data-stir")]).toEqual(["sleep", false, true]);
    expect(screen.queryByText("골골")).toBeNull();
  });

  const DAY9 = new Date(2026, 12 - 1, 9, 13);
  const NEWS9 = messages.ko.news.items.n13;
  const bubble = () => screen.getByRole("region", { name: "후미네 마당 무대" }).querySelector("p")?.textContent ?? null;
  const tapFumi = () => userEvent.click(screen.getByRole("button", { name: "후미" }));
  const REPLIES = messages.ko.note.items;

  it("AC-1 AC-4 평소에는 처음 열어도 말풍선이 없고, 봉투를 보내기 전에 누르면 그날 소식을 말하며 우체통 봉투는 그대로다", async () => {
    const { repo } = await renderYard(DAY9);
    await waitFor(async () => expect((await repo.profiles.getAll())[0]?.yard?.speechOn).toBe("2026-12-09"));
    expect(bubble()).toBeNull();
    await tapFumi();
    expect(bubble()).toBe(NEWS9);
    expect(recall(NEWS_OPENED_KEY)).toBeNull();
  });

  it("AC-4 보낸 봉투의 답장을 펴기 전에는 소식을, 편 뒤에는 그 답장을 말한다", async () => {
    const { store } = await renderYard(DAY9, { sent: [8, 9] });
    await tapFumi();
    expect(bubble()).toBe(NEWS9);
    cleanup();
    const { entries } = store.getState();
    markReplyOpened(entries.find((e) => e.localDate === "2026-12-09")!.id);
    renderStore(store);
    await tapFumi();
    expect(bubble()).toBe(REPLIES.j07);
  });

  it("AC-5 답장을 끄면 펴 본 답장이 있어도 소식을, 소식을 끄면 펴 본 답장만 말하고, 둘 다 끄면 웃기만 한다", async () => {
    const { store } = await renderYard(DAY9, { sent: [9] });
    const { entries } = store.getState();
    markReplyOpened(entries[0]!.id);
    cleanup();
    for (const [off, said] of [
      [{ notesOff: true }, NEWS9],
      [{ newsOff: true }, REPLIES.j02],
      [{ notesOff: true, newsOff: true }, null],
    ] as const) {
      store.setState({ profiles: [updateProfile(undefined, off, clockAt(DAY9))] });
      renderStore(store);
      await tapFumi();
      expect([off, bubble()]).toEqual([off, said]);
      expect(screen.getByRole("button", { name: "후미" }).hasAttribute("data-hop")).toBe(true);
      cleanup();
    }
  });

  it("AC-6 쓰다듬기 아이콘은 대답을 띄우지 않는다", async () => {
    await renderYard(DAY9);
    await userEvent.click(screen.getByRole("button", { name: "쓰다듬기" }));
    expect(bubble()).toBeNull();
  });

  it("AC-6 친구가 오는 날 친구가 있는 시각이면 친구가 마당에 있고, 누르면 한마디 한다", async () => {
    await renderYard(new Date(2026, 12 - 1, 7, 12, 40), { sent: [1, 2, 3, 4, 5, 6] });
    expect(await screen.findByText("소바가 놀러 왔어.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "소바" }));
    expect(screen.getByText("낮잠 자기 좋은 날이야.")).toBeTruthy();
    expect(numbers()[2]).toEqual(["만난 친구", "1명"]);
  });
});

describe("마당 찍기 입구(웹)", () => {
  it("AC-1 단골이 아니면 시계 옆 찍기가 잠긴 채 보이고, 누르면 단골은 앱에서 열려요 시트가 열린다", async () => {
    await renderYard(new Date(2026, 11, 3, 13));
    const row = screen.getByRole("heading", { name: "후미네 마당" }).parentElement!;
    const snap = within(row).getByRole("button", { name: "찍기 단골에게 열려요" });
    expect(snap.textContent).toBe("찍기");
    await userEvent.click(snap);
    expect(await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "마당 찍기" })).toBeNull();
  });
});
