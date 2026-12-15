import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { usePurr } from "./usePurr";
import { YardStage } from "./YardStage";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NOW = new Date(2026, 11, 9, 22, 10);
type Props = Partial<Parameters<typeof YardStage>[0]>;

function renderStage(props: Props = {}) {
  renderWithIntl(<Stage {...props} />);
}

/** 화면처럼 문지르기가 골골을 켜는 무대 */
function Stage(props: Props) {
  const { purring, purr } = usePurr();
  return <YardStage petted={purring} onStroke={purr} now={NOW} speech="볕이 좋다." answer="" pose="drowsy" headTurn={false} leaves={0} visitors={[]} todayMood={5} friendLine={() => "나 여기 좀 더 있을래."} {...props} />;
}

describe("후미네 마당 무대", () => {
  it("AC-3 깨어 있는 후미를 누르면 그날 기분과 상관없이 웃으며 뛰고, 힘들어 날에는 잔잔하게 웃는다", async () => {
    for (const [todayMood, pose, face] of [
      [null, "sulky", "great"],
      [2, "sunset", "great"],
      [3, "nap", "great"],
      [5, "drowsy", "great"],
      [1, "sulky", "good"],
    ] as const) {
      renderStage({ pose, todayMood });
      const fumi = screen.getByRole("button", { name: "후미" });
      expect(fumi.hasAttribute("data-hop")).toBe(false);
      await userEvent.click(fumi);
      expect([todayMood, fumi.getAttribute("data-face"), fumi.hasAttribute("data-hop")]).toEqual([todayMood, face, true]);
      cleanup();
    }
  });

  it("AC-3 웃는 얼굴은 2.4초 뒤 자세의 얼굴로 돌아가고, 웃는 동안 다시 누르면 다시 뛰고 그때부터 다시 잰다", () => {
    vi.useFakeTimers();
    renderStage({ pose: "sulky", todayMood: null });
    const fumi = screen.getByRole("button", { name: "후미" });
    fireEvent.click(fumi);
    const hop = fumi.getAttribute("data-hop");
    act(() => vi.advanceTimersByTime(2000));
    fireEvent.click(fumi);
    expect(fumi.getAttribute("data-hop")).not.toBe(hop);
    act(() => vi.advanceTimersByTime(2000));
    expect(fumi.getAttribute("data-face")).toBe("great");
    act(() => vi.advanceTimersByTime(400));
    expect([fumi.getAttribute("data-face"), fumi.hasAttribute("data-hop")]).toEqual(["meh", false]);
  });

  it("AC-3 누르면 대답이 5초 떠 있다 먼저 건 말로 돌아오고, 대답하는 동안 다시 누르면 그때부터 다시 잰다", () => {
    vi.useFakeTimers();
    renderStage({ speech: "소바가 놀러 왔어.", answer: "하늘이 참 예쁘더라." });
    const said = () => document.querySelector("p")?.textContent ?? null;
    const fumi = screen.getByRole("button", { name: "후미" });
    expect(said()).toBe("소바가 놀러 왔어.");
    fireEvent.click(fumi);
    expect(said()).toBe("하늘이 참 예쁘더라.");
    act(() => vi.advanceTimersByTime(4000));
    fireEvent.click(fumi);
    act(() => vi.advanceTimersByTime(4999));
    expect(said()).toBe("하늘이 참 예쁘더라.");
    act(() => vi.advanceTimersByTime(1));
    expect(said()).toBe("소바가 놀러 왔어.");
  });

  it("AC-3 AC-5 먼저 건 말이 없으면 대답이 끝난 뒤 말풍선도 없고, 대답할 말이 없으면 뛰기만 한다", () => {
    vi.useFakeTimers();
    renderStage({ speech: "", answer: "하늘이 참 예쁘더라." });
    expect(document.querySelector("p")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "후미" }));
    expect(document.querySelector("[aria-live] p")?.textContent).toBe("하늘이 참 예쁘더라.");
    act(() => vi.advanceTimersByTime(5000));
    expect(document.querySelector("p")).toBeNull();
    cleanup();
    renderStage({ speech: "", answer: "" });
    fireEvent.click(screen.getByRole("button", { name: "후미" }));
    expect(document.querySelector("p")).toBeNull();
    expect(screen.getByRole("button", { name: "후미" }).hasAttribute("data-hop")).toBe(true);
  });

  it("AC-7 서 있는 친구가 하나면 대답이 왼쪽으로, 셋이 모이는 날은 머리 위로 비키고, 소바만 온 날은 제자리다. 먼저 건 말도 같은 자리에 뜬다", () => {
    const place = () => document.querySelector("p")?.parentElement?.getAttribute("data-aside") ?? null;
    for (const [visitors, aside] of [
      [[], null],
      [["soba"], null],
      [["pote"], "left"],
      [["yuzu"], "left"],
      [["soba", "pote", "yuzu"], "above"],
    ] as const) {
      renderStage({ speech: "소바가 놀러 왔어.", answer: "하늘이 참 예쁘더라.", visitors });
      expect([visitors, place()]).toEqual([visitors, aside]);
      fireEvent.click(screen.getByRole("button", { name: "후미" }));
      expect([visitors, place()]).toEqual([visitors, aside]);
      cleanup();
    }
  });

  it("말풍선 점은 친구를 비키면 머리 쪽으로 벌어지고, 마중 나온 후미에게는 바로 아래로, 셋이 모이는 날은 그리지 않는다", () => {
    const dots = () => {
      const svg = document.querySelector("p svg");
      if (!svg) return null;
      const [big, small] = [...svg.querySelectorAll("circle")].map((dot) => Number(dot.getAttribute("cx")));
      return small! - big! > 10 ? "far" : "near";
    };
    for (const [visitors, pose, want] of [
      [[], "rest", "near"],
      [["soba"], "rest", "near"],
      [["pote"], "rest", "far"],
      [["yuzu"], "greet", "near"],
      [["soba", "pote", "yuzu"], "greet", null],
    ] as const) {
      renderStage({ speech: "친구가 놀러 왔어.", answer: "", visitors, pose });
      expect([visitors, pose, dots()]).toEqual([visitors, pose, want]);
      cleanup();
    }
  });

  it("골골하는 동안은 말풍선을 거두고, 꾸벅 글씨는 말풍선이 없을 때만 쓴다", () => {
    renderStage({ speech: "여기가 우리 마당이야.", answer: "", petted: true });
    expect(document.querySelector("p")).toBeNull();
    expect(screen.getByText("골골")).toBeTruthy();
    cleanup();
    renderStage({ speech: "여기가 우리 마당이야.", answer: "", pose: "doze" });
    expect(screen.queryByText("꾸벅")).toBeNull();
    cleanup();
    renderStage({ speech: "", answer: "", pose: "doze" });
    expect(screen.getByText("꾸벅")).toBeTruthy();
  });

  it("AC-6 자는 후미를 누르면 뒤척이기만 하고 잘 자라는 말이 그대로다", () => {
    renderStage({ pose: "sleep", speech: "잘 자, 내일 봐", answer: "하늘이 참 예쁘더라." });
    const fumi = screen.getByRole("button", { name: "후미" });
    fireEvent.click(fumi);
    expect([document.querySelector("p")?.textContent, fumi.hasAttribute("data-stir")]).toEqual(["잘 자, 내일 봐", true]);
  });

  it("AC-2 불을 끈 밤에는 후미가 자고 후미네 집 창만 꺼진다", async () => {
    renderStage({ pose: "sleep" });
    const fumi = screen.getByRole("button", { name: "후미" });
    expect(fumi.getAttribute("data-face")).toBe("sleep");
    // 자는 후미를 누르면 깨지 않고 뒤척이기만 한다
    await userEvent.click(fumi);
    expect(fumi.getAttribute("data-face")).toBe("sleep");
    expect(fumi.hasAttribute("data-stir")).toBe(true);
    const windows = document.querySelectorAll("[data-part='home-window']");
    expect(windows).toHaveLength(1);
    expect(windows[0]?.getAttribute("data-window")).toBe("dark");
  });

  it("AC-3 비운 날 하루에 낙엽 다섯 잎씩 쌓이고, 사흘이면 시안의 열네 잎이 다 쌓인다", async () => {
    renderStage({ leaves: 1 });
    expect(document.querySelectorAll("[data-part='leaf']")).toHaveLength(5);
    cleanup();
    renderStage({ leaves: 4 });
    expect(document.querySelectorAll("[data-part='leaf']")).toHaveLength(14);
  });

  it("AC-6 와 있는 친구를 누르면 손글씨로 한마디 한다", async () => {
    renderStage({ visitors: ["soba"] });
    expect(screen.queryByText("나 여기 좀 더 있을래.")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "소바" }));
    expect(screen.getByText("나 여기 좀 더 있을래.")).toBeTruthy();
  });

  it("AC-1 셋이 모이는 날에는 세 친구가 저마다 자리에 있고, 소바는 후미 등 위에 엎드린다", async () => {
    renderStage({ visitors: ["soba", "pote", "yuzu"], friendLine: (f) => `${f} 한마디` });
    const soba = screen.getByRole("button", { name: "소바" });
    expect(soba.parentElement?.contains(screen.getByRole("button", { name: "후미" }))).toBe(true);
    expect(screen.getByRole("button", { name: "포테" }).getAttribute("data-friend")).toBe("pote");
    expect(screen.getByRole("button", { name: "유즈" }).hasAttribute("data-gathered")).toBe(true);
    // 한 친구를 누르면 그 친구만 말한다
    await userEvent.click(screen.getByRole("button", { name: "포테" }));
    expect(screen.getByText("pote 한마디")).toBeTruthy();
    expect(screen.queryByText("yuzu 한마디")).toBeNull();
  });

  it("AC-1 시간대 자세마다 Figma 시간대 판의 얼굴과 작은 선을 쓰고, 꾸벅과 졸린 눈은 z 없이 눈만 감는다", () => {
    const cases = [
      ["stretch", "good"],
      ["doze", "sleep"],
      ["sunset", "base"],
      ["drowsy", "sleep"],
      ["roll", "great"],
      ["nap", "sleep"],
      ["rest", "good"],
      ["greet", "good"],
    ] as const;
    for (const [pose, face] of cases) {
      renderStage({ pose });
      const fumi = screen.getByRole("button", { name: "후미" });
      expect([fumi.getAttribute("data-pose"), fumi.getAttribute("data-face")]).toEqual([pose, face]);
      cleanup();
    }
    renderStage({ pose: "doze", speech: "" });
    expect(screen.getByText("꾸벅")).toBeTruthy();
    // 꾸벅 졸다가 문지르면 골골만 남는다
    const dozing = screen.getByRole("button", { name: "후미" });
    fireEvent.pointerDown(dozing, { clientX: 0, clientY: 0 });
    fireEvent.pointerMove(dozing, { clientX: 70, clientY: 0 });
    expect(screen.queryByText("꾸벅")).toBeNull();
    expect(screen.getByText("골골")).toBeTruthy();
  });

  it("AC-2 후미를 문지르면 골골하고 한 번 쓰다듬은 것으로 세며, 문지르고 뗀 누르기는 뛰게 하지 않는다", () => {
    const onRub = vi.fn();
    renderStage({ pose: "sunset", onRub, speech: "", answer: "하늘이 참 예쁘더라." });
    const fumi = screen.getByRole("button", { name: "후미" });
    fireEvent.pointerDown(fumi, { clientX: 100, clientY: 50 });
    fireEvent.pointerMove(fumi, { clientX: 130, clientY: 50 });
    expect(onRub).not.toHaveBeenCalled();
    fireEvent.pointerMove(fumi, { clientX: 100, clientY: 50 });
    expect(onRub).toHaveBeenCalledTimes(1);
    expect(fumi.hasAttribute("data-purr")).toBe(true);
    expect(fumi.getAttribute("data-face")).toBe("good");
    expect(screen.getByText("골골")).toBeTruthy();
    fireEvent.pointerUp(fumi);
    fireEvent.click(fumi);
    expect([fumi.getAttribute("data-face"), fumi.hasAttribute("data-hop")]).toEqual(["good", false]);
    // 문지르기는 대답을 띄우지 않는다
    expect(document.querySelector("p")).toBeNull();
  });

  it("AC-3 골골하는 동안 누른 것은 미뤄 두었다가 뒤늦게 뛰지 않는다", () => {
    vi.useFakeTimers();
    renderStage({ pose: "sunset" });
    const fumi = screen.getByRole("button", { name: "후미" });
    fireEvent.pointerDown(fumi, { clientX: 0, clientY: 0 });
    fireEvent.pointerMove(fumi, { clientX: 70, clientY: 0 });
    fireEvent.pointerUp(fumi);
    fireEvent.click(fumi);
    act(() => vi.advanceTimersByTime(1500));
    fireEvent.click(fumi);
    act(() => vi.advanceTimersByTime(900));
    expect([fumi.hasAttribute("data-purr"), fumi.hasAttribute("data-hop"), fumi.getAttribute("data-face")]).toEqual([false, false, "base"]);
  });

  it("AC-2 누르지 않고 지나가는 마우스와 자는 후미를 문지르는 것은 쓰다듬기로 세지 않는다", () => {
    const onRub = vi.fn();
    renderStage({ pose: "sunset", onRub });
    const fumi = screen.getByRole("button", { name: "후미" });
    fireEvent.pointerMove(fumi, { clientX: 0, clientY: 0 });
    fireEvent.pointerMove(fumi, { clientX: 200, clientY: 0 });
    expect(onRub).not.toHaveBeenCalled();
    cleanup();
    renderStage({ pose: "sleep", onRub });
    const asleep = screen.getByRole("button", { name: "후미" });
    fireEvent.pointerDown(asleep, { clientX: 0, clientY: 0 });
    fireEvent.pointerMove(asleep, { clientX: 100, clientY: 0 });
    expect(onRub).not.toHaveBeenCalled();
    expect(asleep.hasAttribute("data-stir")).toBe(true);
    expect(asleep.hasAttribute("data-purr")).toBe(false);
  });

  it("AC-2 고개 움직이기가 열리면 문지르는 동안 손가락 쪽으로 고개를 돌리고, 열리기 전에는 정면을 본다", () => {
    for (const headTurn of [false, true]) {
      renderStage({ pose: "sunset", headTurn });
      const fumi = screen.getByRole("button", { name: "후미" });
      expect(fumi.hasAttribute("data-turn")).toBe(false);
      fireEvent.pointerDown(fumi, { clientX: 0, clientY: 0 });
      fireEvent.pointerMove(fumi, { clientX: 70, clientY: 0 });
      expect(fumi.hasAttribute("data-turn")).toBe(headTurn);
      expect(fumi.querySelector("[data-part='head']")).not.toBeNull();
      cleanup();
    }
  });

  it("AC-2 단골 낮에는 해에서 퍼지는 햇살과 후미 밑의 볕이 있고, 무료 낮과 단골 저녁에는 없다", () => {
    const noon = new Date(2026, 11, 9, 13);
    renderStage({ now: noon, regular: true });
    expect(document.querySelector("[data-part='sun-beams']")).not.toBeNull();
    cleanup();
    renderStage({ now: noon });
    expect(document.querySelector("[data-part='sun-beams']")).toBeNull();
    cleanup();
    renderStage({ now: new Date(2026, 11, 9, 18), regular: true });
    expect(document.querySelector("[data-part='sun-beams']")).toBeNull();
    expect(document.querySelector("[data-part='sky-glow']")?.getAttribute("data-sky")).toBe("dusk");
  });

  it("AC-2 무료 마당은 시간대마다 기본 하늘이다", () => {
    for (const hour of [7, 13, 18, 22]) {
      renderStage({ now: new Date(2026, 11, 9, hour) });
      expect(document.querySelector("[data-part='sky-glow']")).toBeNull();
      cleanup();
    }
  });

  it("AC-1 입은 옷은 후미 버튼 안에서 후미 그림과 같은 좌표로 겹치고, 없으면 겹치지 않는다", () => {
    renderStage({ wear: { head: "ribbon", neck: "greenScarf" } });
    const fumi = screen.getByRole("button", { name: "후미" });
    expect(fumi.querySelector("[data-item]")?.closest("svg")?.getAttribute("viewBox")).toBe("0 0 156 130");
    expect([...fumi.querySelectorAll("[data-item]")].map((e) => e.getAttribute("data-item"))).toEqual(["greenScarf", "ribbon"]);
    cleanup();
    renderStage();
    expect(document.querySelector("[data-item]")).toBeNull();
  });

  it("AC-10 머리에 쓴 것은 머리와 함께 움직이는 묶음 안에, 목도리는 그 밖의 몸에 그린다", () => {
    renderStage({ wear: { head: "hat", neck: "scarf" } });
    const fumi = screen.getByRole("button", { name: "후미" });
    const withHead = (item: string) => fumi.querySelector(`[data-item='${item}']`)?.closest("[data-part='head']") !== null;
    expect([withHead("hat"), withHead("scarf")]).toEqual([true, false]);
  });

  it("AC-5 고른 마당 테마는 무대 안에 날씨를 내리고 옷 그림에는 섞이지 않는다. 기본 마당은 날씨가 없다", async () => {
    renderStage({ wear: { head: "hat", yard: "blossom" } });
    const stage = screen.getByRole("region", { name: "후미네 마당 무대" });
    await waitFor(() => expect(stage.querySelector("[data-weather]")?.getAttribute("data-weather")).toBe("blossom"));
    expect(stage.querySelector("[data-item]")?.getAttribute("data-item")).toBe("hat");
    cleanup();
    renderStage({ wear: { head: "hat" } });
    expect(document.querySelector("[data-weather]")).toBeNull();
  });
});

describe("후미네 마당 골목 자리", () => {
  it("AC-1 골목 땅 선이 Figma처럼 무대 위에서 206이고 집 세 채와 우체통이 그 위에 서서, 후미네 집 귀가 지붕 비탈에 닿는다", () => {
    renderStage();
    expect(document.querySelector("[data-part='ground']")?.getAttribute("y1")).toBe("206");
    // 집 묶음 위끝(지붕 위끝)은 땅 선보다 95 위다
    expect(document.querySelector("[data-part='houses']")?.getAttribute("transform")).toBe("translate(5 111)");
    // 우체통(높이 63)은 땅 선 위에 선다(Figma 위끝 143.7)
    expect(document.querySelector("[data-part='postbox-spot']")?.getAttribute("y")).toBe("143");
  });
});
