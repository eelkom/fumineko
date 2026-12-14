import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderEmoticon } from "./renderEmoticon";

const image = vi.hoisted(() => ({ value: {} as HTMLImageElement | undefined }));
vi.mock("@/entities/share/cardCanvas", () => ({ svgImage: () => Promise.resolve(image.value) }));

/** 캔버스에 그린 순서를 적는 가짜 2D 문맥. 글 폭은 글자 수의 46배로 잰다 */
function fakeContext() {
  const calls: unknown[][] = [];
  const ctx = {
    font: "",
    fillStyle: "",
    textAlign: "",
    textBaseline: "",
    scale: (...a: unknown[]) => calls.push(["scale", ...a]),
    fillRect: (...a: unknown[]) => calls.push(["fillRect", ctx.fillStyle, ...a]),
    measureText: (text: string) => ({ width: text.length * 46 }),
    fillText: (...a: unknown[]) => calls.push(["fillText", ctx.font, ...a]),
    drawImage: (...a: unknown[]) => calls.push(["drawImage", ...a.slice(1)]),
  };
  return { ctx, calls };
}

function cutWith(caption: string) {
  const cut = document.createElement("div");
  cut.innerHTML = `<span data-part="caption" style="font-weight:700;font-family:Gaegu;color:rgb(58, 29, 14)">${caption}</span><svg data-part="art"></svg>`;
  document.body.appendChild(cut);
  return cut;
}

let made: ReturnType<typeof fakeContext>;
let size: { width: number; height: number };
beforeEach(() => {
  image.value = {} as HTMLImageElement;
  made = fakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (this: HTMLCanvasElement) {
    size = { width: this.width, height: this.height };
    return made.ctx as unknown as CanvasRenderingContext2D;
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(new Blob(["png"], { type: "image/png" })));
  document.documentElement.style.setProperty("--color-bg", "#FCFAF6");
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("이모티콘 컷 PNG", () => {
  it("AC-3 720x720 캔버스에 컷을 두 배로, 종이 바탕과 컷 글, 그림 순서로 그린다", async () => {
    const blob = await renderEmoticon(cutWith("안녕"));
    expect(blob?.type).toBe("image/png");
    expect(size).toEqual({ width: 720, height: 720 });
    expect(made.calls).toEqual([
      ["scale", 2, 2],
      ["fillRect", "#FCFAF6", 0, 0, 360, 360],
      ["fillText", "700 46px Gaegu", "안녕", 180, 63],
      ["drawImage", 0, 0, 360, 360],
    ]);
  });

  it("AC-3 컷 글이 320 폭을 넘으면 넘친 만큼 글자를 줄여 쓴다", async () => {
    await renderEmoticon(cutWith("가나다라마바사아자차"));
    expect(made.calls.find((c) => c[0] === "fillText")?.[1]).toBe("700 32px Gaegu");
  });

  it("그림을 이미지로 옮기지 못하면 null이다", async () => {
    image.value = undefined;
    expect(await renderEmoticon(cutWith("안녕"))).toBeNull();
  });
});
