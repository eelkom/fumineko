import { cleanup, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/renderWithIntl";
import { YardStage } from "./YardStage";

afterEach(cleanup);

const NOW = new Date(2026, 11, 9, 22, 10);
type Props = Partial<Parameters<typeof YardStage>[0]>;

function renderStage(props: Props = {}) {
  renderWithIntl(<YardStage now={NOW} speech="볕이 좋다." pose="drowsy" headTurn={false} leaves={0} visitors={[]} todayMood={5} friendLine={() => "나 여기 좀 더 있을래."} onRub={() => {}} {...props} />);
}

describe("후미네 마당 무대", () => {
  it("AC-1 후미를 누르면 그날 기분 표정을 잠깐 짓는다", async () => {
    renderStage({ pose: "sulky" });
    const fumi = screen.getByRole("button", { name: "후미" });
    expect(fumi.getAttribute("data-face")).toBe("meh");
    await userEvent.click(fumi);
    expect(fumi.getAttribute("data-face")).toBe("great");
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
    renderStage({ pose: "doze" });
    expect(screen.getByText("꾸벅")).toBeTruthy();
    // 꾸벅 졸다가 문지르면 골골만 남는다
    const dozing = screen.getByRole("button", { name: "후미" });
    fireEvent.pointerDown(dozing, { clientX: 0, clientY: 0 });
    fireEvent.pointerMove(dozing, { clientX: 70, clientY: 0 });
    expect(screen.queryByText("꾸벅")).toBeNull();
    expect(screen.getByText("골골")).toBeTruthy();
  });

  it("AC-2 후미를 문지르면 골골하고 한 번 쓰다듬은 것으로 세며, 문지르고 뗀 누르기는 기분 표정으로 바꾸지 않는다", () => {
    const onRub = vi.fn();
    renderStage({ pose: "sunset", onRub });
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
    expect(fumi.getAttribute("data-face")).toBe("good");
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
    const wear = fumi.querySelector("[data-wear]");
    expect(wear?.getAttribute("viewBox")).toBe("0 0 156 130");
    expect([...wear!.querySelectorAll("[data-item]")].map((e) => e.getAttribute("data-item"))).toEqual(["greenScarf", "ribbon"]);
    cleanup();
    renderStage();
    expect(document.querySelector("[data-wear]")).toBeNull();
  });

  it("AC-5 고른 마당 테마는 무대 안에 날씨를 내리고 옷 그림에는 섞이지 않는다. 기본 마당은 날씨가 없다", () => {
    renderStage({ wear: { head: "hat", yard: "blossom" } });
    const stage = screen.getByRole("region", { name: "후미네 마당 무대" });
    expect(stage.querySelector("[data-weather]")?.getAttribute("data-weather")).toBe("blossom");
    expect(stage.querySelector("[data-wear]")?.getAttribute("data-wear")).toBe("hat");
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
