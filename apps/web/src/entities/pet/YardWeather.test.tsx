import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { YardWeather } from "./YardWeather";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const weather = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-weather]")!;

describe("마당 테마 날씨(YardWeather)", () => {
  it("AC-6 눈 오는 마당은 눈송이 9~12개, 벚꽃 마당은 꽃잎 8~10개가 무대 안에서 내린다", () => {
    const snow = weather(render(<YardWeather theme="snow" ground={211} />).container);
    expect(snow.dataset.weather).toBe("snow");
    expect(snow.querySelectorAll("circle").length).toBeGreaterThanOrEqual(9);
    expect(snow.querySelectorAll("circle").length).toBeLessThanOrEqual(12);
    cleanup();
    const petals = weather(render(<YardWeather theme="blossom" ground={211} />).container);
    expect(petals.querySelectorAll("path").length).toBeGreaterThanOrEqual(8);
    expect(petals.querySelectorAll("path").length).toBeLessThanOrEqual(10);
    expect(petals.getAttribute("aria-hidden")).toBe("true");
  });

  it("AC-6 한 알은 그림 자리에서 시작해 무대 위 바깥에서 나와 땅에서 사라지고, 알마다 시작 때가 다르다", () => {
    const snow = weather(render(<YardWeather theme="snow" ground={211} />).container);
    const flakes = [...snow.children] as HTMLElement[];
    const first = flakes[0]!.style;
    expect(first.top).toBe("30px");
    expect(first.getPropertyValue("--fall-from")).toBe("-38px");
    expect(first.getPropertyValue("--fall-to")).toBe("181px");
    const delays = new Set(flakes.map((f) => f.style.getPropertyValue("--fall-delay")));
    expect(delays.size).toBe(flakes.length);
    // 눈은 약 5초에 내려오고, 작은 눈(4px)은 조금 느리다
    const seconds = new Set(flakes.map((f) => f.style.getPropertyValue("--fall-seconds")));
    expect([...seconds].sort()).toEqual(["5s", "6s"]);
    expect(flakes.filter((f) => f.style.getPropertyValue("--fall-seconds") === "6s").every((f) => f.querySelector("circle")?.getAttribute("r") === "2")).toBe(true);
  });

  it("AC-6 꽃잎은 내려오는 동안 오른쪽으로 흐른다", () => {
    const petal = (weather(render(<YardWeather theme="blossom" ground={211} />).container).children[0] as HTMLElement).style;
    expect(petal.getPropertyValue("--fall-seconds")).toBe("4s");
    expect(parseFloat(petal.getPropertyValue("--drift-from"))).toBeLessThan(0);
    expect(parseFloat(petal.getPropertyValue("--drift-to"))).toBeGreaterThan(0);
  });

  it("AC-6 앱이 뒤로 가면 멈춤 표시가 붙고 돌아오면 풀린다", () => {
    let state: DocumentVisibilityState = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => state);
    const snow = weather(render(<YardWeather theme="snow" ground={211} />).container);
    expect(snow.hasAttribute("data-hidden")).toBe(false);
    state = "hidden";
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(snow.hasAttribute("data-hidden")).toBe(true);
    state = "visible";
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    expect(snow.hasAttribute("data-hidden")).toBe(false);
  });

  it("AC-6 무대가 화면 밖으로 나가면 멈춤 표시가 붙는다", () => {
    let report: IntersectionObserverCallback = () => {};
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(cb: IntersectionObserverCallback) {
          report = cb;
        }
        observe() {}
        disconnect() {}
      },
    );
    const snow = weather(render(<YardWeather theme="snow" ground={211} />).container);
    act(() => report([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(snow.hasAttribute("data-offscreen")).toBe(true);
    act(() => report([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(snow.hasAttribute("data-offscreen")).toBe(false);
    vi.unstubAllGlobals();
  });

  it("AC-6 동작 줄이기 설정이면 움직임을 끄고, 멈춤 표시가 붙으면 그 자리에서 멈춘다", () => {
    const css = readFileSync(join(__dirname, "YardWeather.module.css"), "utf8").replace(/\s+/g, " ");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.weather \* \{ animation: none !important; \} \}/);
    expect(css).toMatch(/\.weather\[data-offscreen\] \*, \.weather\[data-hidden\] \* \{ animation-play-state: paused !important; \}/);
    expect(css).toMatch(/\.weather\[data-still\] \* \{ animation: none !important; \}/);
    // 눈은 좌우 6px 안쪽에서 흔들리고 꽃잎은 3초에 한 바퀴 돈다
    expect(css).toMatch(/translateX\(-3px\).*translateX\(3px\)/);
    expect(css).toMatch(/animation: spin 3s linear infinite/);
  });

  it("AC-5 꾸미기 칸 그림은 멈춘 한 장면이다", () => {
    expect(weather(render(<YardWeather theme="blossom" ground={211} still />).container).hasAttribute("data-still")).toBe(true);
  });
});
