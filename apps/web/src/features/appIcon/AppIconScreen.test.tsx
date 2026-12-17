import { cleanup, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { AppIconScreen } from "./AppIconScreen";

const FREE = { active: false, plan: null, source: null, trialEndsAt: null, willRenew: false, periodEndsAt: null };
const TRIAL = { active: true, plan: "yearly", source: "store", trialEndsAt: new Date("2026-12-20T00:00:00Z"), willRenew: true, periodEndsAt: null };
const state = vi.hoisted(() => ({
  status: null as unknown,
  available: true,
  current: "basic" as string,
  fail: false,
  set: [] as string[],
  replaced: [] as string[],
}));
vi.mock("@/entities/dangol/useDangolStatus", () => ({ useDangolStatus: () => ({ status: state.status }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: (href: string) => state.replaced.push(href) }) }));
vi.mock("@/platform/appIcon/appIconBridge", () => ({
  appIconBridge: {
    get available() {
      return state.available;
    },
    current: async () => state.current,
    set: async (id: string) => {
      if (state.fail) throw new Error("declined");
      state.set.push(id);
      state.current = id;
    },
  },
}));
vi.mock("@/platform/reportError", () => ({ reportError: vi.fn() }));
vi.mock("@/entities/dangol/DangolDoor", () => ({ DangolDoor: () => <div role="dialog" aria-label="단골 결제 화면" /> }));

beforeEach(() => {
  state.status = TRIAL;
  state.available = true;
  state.replaced = [];
  state.current = "basic";
  state.fail = false;
  state.set = [];
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const names = ["기본", "우표 허리", "노랑", "밤", "겨울"];
const choice = (name: string | RegExp) => screen.getByRole("button", { name });

describe("앱 아이콘 화면", () => {
  it("AC-3 다섯 아이콘이 기본부터 있고 지금 아이콘에 쓰는 중 딱지가 있다", async () => {
    state.current = "night";
    renderWithIntl(<AppIconScreen />);
    await waitFor(() => expect(choice("밤").getAttribute("aria-pressed")).toBe("true"));
    expect(screen.getAllByRole("listitem").map((li) => li.querySelector("button")?.textContent)).toEqual(names);
    expect(choice("밤").parentElement?.textContent).toContain("쓰는 중");
    expect(choice("기본").getAttribute("aria-pressed")).toBe("false");
  });

  it("AC-4 체험 중인 단골도 고를 수 있다(후미를 만나기 전이어도 결제 상태만 본다)", async () => {
    renderWithIntl(<AppIconScreen />);
    await waitFor(() => expect(choice("기본").getAttribute("aria-pressed")).toBe("true"));
    expect(screen.queryByText("단골에게 열려요")).toBeNull();
    expect(choice("밤")).toBeTruthy();
  });

  it("AC-5 단골인지 스토어 답이 오기 전에는 잠금도 결제 화면도 없고 고를 수 없다", async () => {
    state.status = null;
    renderWithIntl(<AppIconScreen />);
    await waitFor(() => expect(choice("기본").getAttribute("aria-pressed")).toBe("true"));
    expect(screen.queryByRole("button", { name: "단골 혜택 보기" })).toBeNull();
    await userEvent.click(choice("밤"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(state.set).toEqual([]);
  });

  it("AC-7 아이콘을 바꿀 수 없는 기기로 들어오면 설정으로 돌려보낸다", async () => {
    state.available = false;
    renderWithIntl(<AppIconScreen />);
    await waitFor(() => expect(state.replaced).toEqual(["/ko/app/me/settings"]));
  });

  it("AC-4 단골이 고르면 홈 화면 아이콘이 바로 바뀌고 딱지가 옮겨 간다", async () => {
    renderWithIntl(<AppIconScreen />);
    await waitFor(() => expect(choice("기본").getAttribute("aria-pressed")).toBe("true"));
    await userEvent.click(choice("겨울"));
    await waitFor(() => expect(choice("겨울").getAttribute("aria-pressed")).toBe("true"));
    expect(state.set).toEqual(["winter"]);
    expect(choice("기본").getAttribute("aria-pressed")).toBe("false");
  });

  it.each([
    ["ios", "고르면 바로 홈 화면 아이콘이 바뀌어요."],
    ["android", "앱을 나가면 홈 화면 아이콘이 바뀌어요."],
  ])("#639 AC-5 %s 앱의 안내는 아이콘이 바뀌는 때를 말한다", async (platform, note) => {
    vi.stubGlobal("Capacitor", { getPlatform: () => platform, isNativePlatform: () => true });
    renderWithIntl(<AppIconScreen />);
    expect(await screen.findByText(note)).toBeTruthy();
  });

  it("AC-5 단골이 아니면 단골 아이콘 넷이 잠겨 있고 누르면 결제 화면이 열리며 아이콘은 그대로다", async () => {
    state.status = FREE;
    renderWithIntl(<AppIconScreen />);
    await waitFor(() => expect(choice("기본").getAttribute("aria-pressed")).toBe("true"));
    for (const name of names.slice(1)) expect(choice(`${name} 단골에게 열려요`)).toBeTruthy();
    await userEvent.click(choice("밤 단골에게 열려요"));
    expect(screen.getByRole("dialog", { name: "단골 결제 화면" })).toBeTruthy();
    expect(state.set).toEqual([]);
  });

  it("AC-5 단골이 아니면 단골 혜택 보기가 결제 화면을 연다", async () => {
    state.status = FREE;
    renderWithIntl(<AppIconScreen />);
    await userEvent.click(screen.getByRole("button", { name: "단골 혜택 보기" }));
    expect(screen.getByRole("dialog", { name: "단골 결제 화면" })).toBeTruthy();
  });

  it("바꾸지 못하면 지금 아이콘을 그대로 두고 한 줄로 알린다", async () => {
    state.fail = true;
    renderWithIntl(<AppIconScreen />);
    await waitFor(() => expect(choice("기본").getAttribute("aria-pressed")).toBe("true"));
    await userEvent.click(choice("노랑"));
    await screen.findByText("아이콘을 바꾸지 못했어요. 다시 해 볼까요?");
    expect(choice("기본").getAttribute("aria-pressed")).toBe("true");
  });
});
