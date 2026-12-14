import { act, cleanup, render, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Alley, useSky } from "./Alley";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function SkyProbe() {
  return <span>{useSky()}</span>;
}

describe("지금 하늘(useSky)", () => {
  it("AC-1 서버 렌더와 첫 그림은 낮 하늘이다", () => {
    expect(renderToString(<SkyProbe />)).toContain("day");
  });

  it("AC-1 화면을 연 채로 시각이 바뀌면 5분 안에 하늘을 다시 본다", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 8, 58));
    const { result } = renderHook(() => useSky());
    expect(result.current).toBe("morning");
    act(() => vi.advanceTimersByTime(5 * 60 * 1000));
    expect(result.current).toBe("day");
  });

  it("AC-1 탭이 다시 보이면 바로 하늘을 다시 본다", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 16, 59));
    const { result } = renderHook(() => useSky());
    expect(result.current).toBe("day");
    vi.setSystemTime(new Date(2026, 10, 28, 19, 40));
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current).toBe("night");
  });
});

describe("후미가 사는 골목 그림(Alley)", () => {
  it("AC-1 받은 하늘로 그리고, 우체통은 기본으로 있고 끌 수 있다", () => {
    const { container, rerender } = render(<Alley sky="dusk" />);
    expect(container.querySelector("svg")?.getAttribute("data-sky")).toBe("dusk");
    expect(container.querySelector("[data-part='postbox']")).not.toBeNull();
    rerender(<Alley sky="dusk" postbox={false} />);
    expect(container.querySelector("[data-part='postbox']")).toBeNull();
  });

  it("AC-2 후미네 마당에서 불을 끈 밤에는 후미네 집 창만 꺼진다", () => {
    const { container } = render(<Alley sky="night" homeDark />);
    expect(container.querySelector("[data-part='home-window']")?.getAttribute("data-window")).toBe("dark");
    expect(container.querySelectorAll("[data-window='lit']")).toHaveLength(2);
  });

  it("무대 AC-2 아침과 낮과 저녁은 해와 구름 셋과 굴뚝 연기, 밤은 달과 별 다섯과 불 켜진 창 셋이다", () => {
    const { container, rerender } = render(<Alley sky="morning" />);
    for (const sky of ["morning", "day", "dusk"] as const) {
      rerender(<Alley sky={sky} />);
      expect(container.querySelector("svg")?.getAttribute("data-scene")).toBe("day");
      expect(container.querySelectorAll("[data-sky-item='sun']")).toHaveLength(1);
      expect(container.querySelectorAll("[data-sky-item='cloud']")).toHaveLength(3);
      expect(container.querySelector("[data-part='smoke']")).not.toBeNull();
      expect(container.querySelector("[data-part='stars']")).toBeNull();
      expect(container.querySelectorAll("[data-window='lit']")).toHaveLength(0);
    }
    rerender(<Alley sky="night" />);
    expect(container.querySelector("svg")?.getAttribute("data-scene")).toBe("night");
    expect(container.querySelectorAll("[data-sky-item='moon']")).toHaveLength(1);
    expect(container.querySelectorAll("[data-sky-item='star']")).toHaveLength(5);
    expect(container.querySelectorAll("[data-window='lit']")).toHaveLength(3);
    expect(container.querySelectorAll("[data-window]")).toHaveLength(4);
    expect(container.querySelector("[data-part='smoke']")).toBeNull();
  });

  it("무대 선은 후미 손 선에 맞춰 2.1이고, 그림 묶음 전체가 골목마다 다른 id의 흔들림 필터를 받는다", () => {
    const { container } = render(
      <>
        <Alley sky="day" />
        <Alley sky="day" />
      </>,
    );
    expect(container.querySelector("[data-part='ground']")?.getAttribute("stroke-width")).toBe("2.1");
    const filters = [...container.querySelectorAll("svg > defs > filter")].map((f) => f.id);
    expect(filters).toHaveLength(2);
    expect(new Set(filters).size).toBe(2);
    const groups = [...container.querySelectorAll("svg > g[filter]")].map((g) => g.getAttribute("filter"));
    expect(groups).toEqual(filters.map((id) => `url(#${id})`));
  });

  it("무대 AC-2 바탕은 칠하지 않고 집 세 채는 낮 0.75, 밤 0.85 불투명도다. 엽서는 흰 종이를 깐다", () => {
    const { container, rerender } = render(<Alley sky="day" />);
    expect(container.querySelector("svg > rect")).toBeNull();
    expect(container.querySelector("[data-part='houses']")?.getAttribute("opacity")).toBe("0.75");
    rerender(<Alley sky="night" />);
    expect(container.querySelector("[data-part='houses']")?.getAttribute("opacity")).toBe("0.85");
    rerender(<Alley sky="day" paper />);
    expect(container.querySelector("svg > rect")?.getAttribute("fill")).toBe("#ffffff");
  });

  it.each(["day", "night"] as const)("집 AC-2 AC-3 AC-4 %s: 집 세 채는 시안처럼 땅 선에서 지붕 위끝까지 95이고 벽과 아치 문이 땅 선에 닿는다", (sky) => {
    const { container } = render(<Alley sky={sky} height={240} />);
    // 땅 선 가운데는 무대 위에서 219, 묶음 위끝(지붕 위끝)은 그보다 95 위인 124다
    const houses = container.querySelector("[data-part='houses']")!;
    expect(container.querySelector("[data-part='ground']")?.getAttribute("y1")).toBe("219");
    expect(houses.getAttribute("transform")).toBe("translate(5 124)");
    // 벽은 안쪽으로 선을 그려 바깥 아래 끝(y + height + 선 굵기 절반 1.05)이 묶음 안 95에 닿는다. 벽 높이는 시안 75, 56, 67
    const walls = [...houses.querySelectorAll<SVGRectElement>("[data-part='wall']")];
    expect(walls.map((w) => Math.round((Number(w.getAttribute("height")) + 2.1) * 100) / 100)).toEqual([75, 56, 67]);
    for (const w of walls) expect(Number(w.getAttribute("y")) + Number(w.getAttribute("height")) + 1.05).toBeCloseTo(95);
    // 아치 문은 높이 9(선 포함), 바깥 아래 끝이 95(선 굵기 1.2의 절반 0.6 위가 경로 끝)
    expect(houses.querySelector("[data-part='door']")?.getAttribute("d")).toMatch(/^M72\.1 94\.4V.*86\.6/);
    expect(houses.querySelectorAll("[data-window='lit']")).toHaveLength(sky === "night" ? 3 : 0);
    expect(houses.querySelectorAll("[data-part='smoke']")).toHaveLength(sky === "night" ? 0 : 1);
  });

  it("무대 AC-6 우체통은 받침 아래 끝이 땅 선 가운데에 닿고 POST는 Gaegu 굵게 8, 자간 4%를 style 글꼴로 쓴다", () => {
    const { container } = render(<Alley sky="day" height={240} />);
    const place = container.querySelector("[data-part='postbox']")!.closest("svg")!;
    expect(Number(place.getAttribute("y")) + 63).toBe(219);
    const post = [...container.querySelectorAll("text")].find((t) => t.textContent === "POST")!;
    expect(post.getAttribute("font-family")).toBeNull();
    expect(post.style.fontFamily).toContain("--font-gaegu");
    expect([post.getAttribute("font-size"), post.getAttribute("font-weight"), post.getAttribute("letter-spacing")]).toEqual(["8", "700", "0.32"]);
  });
});

describe("단골 하늘 효과(glow)", () => {
  const items = (c: HTMLElement) => [...c.querySelectorAll("[data-sky-item]")].map((e) => e.getAttribute("data-sky-item"));

  it("AC-2 단골 아침은 노을빛 하늘에 땅에서 뜨는 해, 저녁은 노을 하늘에 오른쪽 위 해, 밤은 연보라 하늘이다", () => {
    const morning = render(<Alley sky="morning" glow />).container;
    expect(morning.querySelector("[data-part='sky-glow']")?.getAttribute("data-sky")).toBe("morning");
    expect(items(morning)).toContain("sunrise");
    expect(items(morning)).not.toContain("sun");
    cleanup();
    const dusk = render(<Alley sky="dusk" glow />).container;
    expect(dusk.querySelector("[data-part='sky-glow']")?.getAttribute("data-sky")).toBe("dusk");
    expect(dusk.querySelector("[data-sky-item='sun']")?.getAttribute("data-side")).toBe("right");
    cleanup();
    const night = render(<Alley sky="night" glow />).container;
    expect(night.querySelector("[data-part='sky-glow']")?.getAttribute("data-sky")).toBe("night");
    expect(items(night)).toContain("moon");
  });

  it("AC-2 낮 하늘은 칠하지 않고(햇살은 마당이 그린다), 무료는 어느 때나 기본 하늘이다", () => {
    expect(render(<Alley sky="day" glow />).container.querySelector("[data-part='sky-glow']")).toBeNull();
    cleanup();
    for (const sky of ["morning", "day", "dusk", "night"] as const) {
      const c = render(<Alley sky={sky} />).container;
      expect(c.querySelector("[data-part='sky-glow']")).toBeNull();
      expect(items(c)).not.toContain("sunrise");
      if (sky === "night") expect(c.querySelector("[data-sky-item='moon']")).not.toBeNull();
      else {
        const sun = c.querySelector("[data-sky-item='sun']");
        expect(sun).not.toBeNull();
        expect(sun?.getAttribute("data-side")).toBeNull();
      }
      cleanup();
    }
  });
});

describe("골목 땅 선 자리", () => {
  it("AC-3 높이만 주면 땅 선은 무대 아래에서 21이다(오늘, 놀기 무대)", () => {
    const { container } = render(<Alley sky="day" height={232} />);
    expect(container.querySelector("[data-part='ground']")?.getAttribute("y1")).toBe("211");
  });
});
