import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stageImage } from "./stageImage";

const copies = vi.hoisted(() => ({ options: [] as unknown[] }));
vi.mock("./cardCanvas", () => ({
  svgImage: (svg: SVGSVGElement, options: unknown) => {
    copies.options.push(options);
    return Promise.resolve({ part: svg.dataset.part });
  },
}));

/** 그린 것을 차례대로 적는 가짜 캔버스 */
function fakeContext() {
  const calls: unknown[][] = [];
  const ctx = {
    font: "",
    fillStyle: "",
    textAlign: "",
    textBaseline: "",
    scale: (...a: unknown[]) => calls.push(["scale", ...a]),
    save: () => {},
    restore: () => {},
    translate: (...a: unknown[]) => calls.push(["translate", ...a]),
    rotate: (a: number) => calls.push(["rotate", Math.round((a * 180) / Math.PI)]),
    drawImage: (image: { part: string }, ...rect: number[]) => calls.push(["drawImage", image.part, ...rect]),
    fillText: (text: string, x: number, y: number) => calls.push(["fillText", text, x, y, ctx.font]),
  };
  return { ctx, calls };
}

/** 요소의 화면 자리를 정해 둔다(jsdom은 배치를 하지 않는다) */
const place = (el: Element, x: number, y: number, width: number, height: number) =>
  vi.spyOn(el, "getBoundingClientRect").mockReturnValue({ left: x, top: y, width, height, x, y, right: x + width, bottom: y + height, toJSON: () => ({}) });

let made: ReturnType<typeof fakeContext>;
beforeEach(() => {
  copies.options = [];
  made = fakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(made.ctx as never);
  Object.defineProperty(document, "fonts", { configurable: true, value: { load: () => Promise.resolve([]) } });
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("숨겨 그린 무대를 한 장으로", () => {
  it("AC-2 SVG 조각을 무대 안 자리 그대로 붙이되, z-index가 높은 상자 안 조각(친구)을 위에 그리고 문패 글은 캔버스로 다시 쓴다", async () => {
    document.body.innerHTML = `
      <section id="stage">
        <div style="position:absolute;z-index:1"><svg data-part="friend"></svg></div>
        <svg data-part="alley"><svg><text style="font-size: 7.5px; font-weight: 700; fill: rgb(58, 29, 14)">후미네</text></svg></svg>
        <div><svg data-part="fumi"></svg></div>
      </section>`;
    const root = document.getElementById("stage")!;
    place(root, 100, 50, 343, 340);
    const [friend, alley, fumi] = [...root.querySelectorAll<SVGSVGElement>("svg[data-part]")];
    place(friend!, 300, 200, 60, 30);
    place(alley!, 100, 50, 343, 232);
    place(fumi!, 200, 260, 150, 125);
    place(root.querySelector("text")!, 110, 160, 20, 8);

    const canvas = await stageImage(root, 3);
    expect(canvas).toMatchObject({ width: 1029, height: 1020 });
    expect(made.calls.filter((c) => c[0] === "drawImage")).toEqual([
      ["drawImage", "alley", 0, 0, 343, 232],
      ["drawImage", "fumi", 100, 210, 150, 125],
      ["drawImage", "friend", 200, 150, 60, 30],
    ]);
    expect(copies.options[0]).toEqual({ size: { width: 343, height: 232 }, dropText: true });
    expect(made.calls.find((c) => c[0] === "fillText")).toEqual(["fillText", "후미네", 20, 114, expect.stringContaining("700 7.5px")]);
  });

  it("무대 상자가 화면에 그려지지 않았으면 그리지 않는다", async () => {
    document.body.innerHTML = `<section id="stage"><svg></svg></section>`;
    expect(await stageImage(document.getElementById("stage"), 3)).toBeUndefined();
    expect(await stageImage(null, 3)).toBeUndefined();
  });
});
