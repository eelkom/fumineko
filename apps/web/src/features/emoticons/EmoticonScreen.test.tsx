import { createSegment } from "@fumineko/domain";
import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRepository } from "@/platform/storage";
import { createAppStore } from "@/store/appStore";
import { AppStoreProvider } from "@/store/AppStoreProvider";
import { clockAt } from "@/test/clock";
import { renderWithIntl } from "@/test/renderWithIntl";
import { EmoticonScreen } from "./EmoticonScreen";

const build = vi.hoisted(() => ({ available: true, active: true, notify: (() => undefined) as (status: object) => void }));
vi.mock("@/platform/buildTarget", () => ({ isAppBuild: true }));
vi.mock("@/platform/billing/service", () => ({
  billing: {
    get available() {
      return build.available;
    },
    status: () => Promise.resolve({ active: build.active, plan: build.active ? "yearly" : null, source: build.active ? "store" : null, trialEndsAt: null, willRenew: build.active, periodEndsAt: null }),
    subscribe: (onChange: (status: object) => void) => {
      build.notify = onChange;
      return () => undefined;
    },
    offers: () => Promise.resolve([]),
  },
}));
const made = vi.hoisted(() => ({ cuts: [] as string[], fails: false }));
vi.mock("./renderEmoticon", () => ({
  renderEmoticon: (cut: HTMLElement) => {
    made.cuts.push(cut.dataset.cut ?? "");
    return made.fails ? Promise.resolve(null) : Promise.resolve(new Blob(["png"], { type: "image/png" }));
  },
}));
const deliverImage = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock("@/entities/share/deliverImage", () => ({ deliverImage }));

const NOW = new Date(2026, 11, 14, 13);

beforeEach(() => {
  build.available = true;
  build.active = true;
  made.cuts = [];
  made.fails = false;
  deliverImage.mockClear();
  URL.createObjectURL = vi.fn(() => "blob:emoticon");
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

function renderScreen() {
  const met = new Date(2026, 11, 1, 9);
  const segments = [createSegment({ now: () => met, uuid: () => "72000000-0000-4000-8000-000000000002" }, { source: "gift" })];
  const store = createAppStore(createMemoryRepository({ segments }), clockAt(NOW));
  renderWithIntl(
    <AppStoreProvider store={store}>
      <EmoticonScreen />
    </AppStoreProvider>,
  );
}

describe("이모티콘 화면", () => {
  it("결제 화면이 열린 채 단골이 되면 격자로 바뀌어도 결제 화면이 사라지지 않는다(이어서 단골이 되었다고 알린다)", async () => {
    build.active = false;
    renderScreen();
    await userEvent.click(await screen.findByRole("button", { name: "단골 알아보기" }));
    await screen.findByRole("dialog");
    act(() => build.notify({ active: true, plan: "yearly", source: "store", trialEndsAt: null, willRenew: true, periodEndsAt: null }));
    await screen.findByRole("button", { name: "최고야!", hidden: true });
    expect(screen.queryByRole("dialog")).not.toBeNull();
  });

  it("AC-1 단골은 머리, 안내, 20컷 격자를 보고 첫 컷이 골라진 채 열리며 다른 컷을 누르면 그 컷이 골라진다", async () => {
    renderScreen();
    expect(await screen.findByRole("heading", { name: "이모티콘" })).toBeTruthy();
    expect(await screen.findByText("하나를 골라 사진에 저장하거나 메시지로 보내요.")).toBeTruthy();
    const cuts = within(screen.getByRole("list")).getAllByRole("button");
    expect(cuts).toHaveLength(20);
    expect(cuts.filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.getAttribute("aria-label"))).toEqual(["안녕"]);
    await userEvent.click(screen.getByRole("button", { name: "같이 놀자" }));
    expect(screen.getByRole("button", { name: "같이 놀자" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "안녕" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("AC-2 컷 글은 고른 언어로 쓰고 순서는 Figma 20컷과 같다", async () => {
    renderScreen();
    const labels = within(await screen.findByRole("list"))
      .getAllByRole("button")
      .map((c) => c.getAttribute("aria-label"));
    expect(labels).toEqual(["안녕", "좋아", "최고야!", "그럭저럭", "별로야", "힘들어", "편지 왔어", "오늘은 땡땡이", "잘 자", "고마워", "좋아해", "힘내", "응원해", "흠...", "같이 놀자", "같이 자는 중", "축하해", "보냈어?", "오늘 기분 최고", "토닥토닥"]);
  });

  it("AC-3 고른 컷의 그림을 미리 만들어 사진에 저장과 메시지로 보내기가 컷 번호 파일로 보낸다", async () => {
    renderScreen();
    const save = await screen.findByRole("button", { name: "사진에 저장" });
    await waitFor(() => expect((save as HTMLButtonElement).disabled).toBe(false));
    expect(made.cuts).toEqual(["hello"]);
    await userEvent.click(save);
    expect(deliverImage).toHaveBeenLastCalledWith(expect.objectContaining({ url: "blob:emoticon" }), "fumineko-emoticon-01.png", "save");

    await userEvent.click(screen.getByRole("button", { name: "토닥토닥" }));
    await waitFor(() => expect(made.cuts).toEqual(["hello", "pat"]));
    const send = screen.getByRole("button", { name: "메시지로 보내기" });
    await waitFor(() => expect((send as HTMLButtonElement).disabled).toBe(false));
    await userEvent.click(send);
    expect(deliverImage).toHaveBeenLastCalledWith(expect.anything(), "fumineko-emoticon-20.png", "send");
  });

  it("AC-3 고른 컷의 그림을 만들지 못하면 버튼은 잠긴 채 까닭을 한 줄 알린다", async () => {
    made.fails = true;
    renderScreen();
    expect(await screen.findByRole("status")).toHaveProperty("textContent", "그림을 만들지 못했어요. 다른 컷을 골랐다가 다시 골라 보세요.");
    expect((screen.getByRole("button", { name: "사진에 저장" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "메시지로 보내기" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("AC-2 친구가 있는 컷은 친구 그림을 받은 뒤 소품까지 그려 저장할 그림을 만든다", async () => {
    renderScreen();
    await userEvent.click(await screen.findByRole("button", { name: "같이 놀자" }));
    await waitFor(() => expect(made.cuts).toContain("play"));
    expect(document.querySelector("[data-cut=play] svg[data-part=art] svg[viewBox='0 0 92 46']")).not.toBeNull();
  });

  it("AC-4 단골이 아니면 주소로 바로 와도 컷과 저장, 보내기 대신 단골 창을 여는 버튼만 있다", async () => {
    build.available = false;
    build.active = false;
    renderScreen();
    expect(await screen.findByText(/이모티콘은 단골에게 열려요/)).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByRole("button", { name: "사진에 저장" })).toBeNull();
    expect(screen.queryByRole("button", { name: "메시지로 보내기" })).toBeNull();
    expect(made.cuts).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "단골 알아보기" }));
    expect(await screen.findByRole("dialog", { name: "단골은 앱에서 열려요" })).toBeTruthy();
  });
});
