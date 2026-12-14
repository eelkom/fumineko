import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deliverImage } from "./deliverImage";

const card = { url: "blob:card", blob: new Blob(["png"], { type: "image/png" }) };
let clicked: { href: string; download: string }[] = [];

function device({ touch, canShare, share = () => Promise.resolve() }: { touch: boolean; canShare: boolean; share?: () => Promise<void> }) {
  window.matchMedia = vi.fn(() => ({ matches: touch }) as MediaQueryList);
  Object.assign(navigator, { canShare: vi.fn(() => canShare), share: vi.fn(share) });
}

beforeEach(() => {
  clicked = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push({ href: this.getAttribute("href") ?? "", download: this.download });
  });
});
afterEach(() => vi.restoreAllMocks());

describe("그림 한 장 보내기", () => {
  it("AC-3 사진에 저장은 파일 공유가 되는 휴대폰에서 공유 시트를 연다", async () => {
    device({ touch: true, canShare: true });
    await deliverImage(card, "fumineko-emoticon-01.png", "save");
    expect(navigator.share).toHaveBeenCalledWith({ files: [expect.objectContaining({ name: "fumineko-emoticon-01.png", type: "image/png" })] });
    expect(clicked).toEqual([]);
  });

  it("AC-3 사진에 저장은 데스크톱이면 공유가 되어도 내려받는다", async () => {
    device({ touch: false, canShare: true });
    await deliverImage(card, "fumineko-emoticon-02.png", "save");
    expect(navigator.share).not.toHaveBeenCalled();
    expect(clicked).toEqual([{ href: "blob:card", download: "fumineko-emoticon-02.png" }]);
  });

  it("AC-3 메시지로 보내기는 파일 공유가 되면 데스크톱에서도 공유 시트를 연다", async () => {
    device({ touch: false, canShare: true });
    await deliverImage(card, "fumineko-emoticon-03.png", "send");
    expect(navigator.share).toHaveBeenCalledTimes(1);
    expect(clicked).toEqual([]);
  });

  it("AC-3 파일 공유가 안 되는 기기에서 메시지로 보내기는 내려받는다", async () => {
    device({ touch: true, canShare: false });
    await deliverImage(card, "fumineko-emoticon-04.png", "send");
    expect(navigator.share).not.toHaveBeenCalled();
    expect(clicked).toEqual([{ href: "blob:card", download: "fumineko-emoticon-04.png" }]);
  });

  it("AC-3 공유 시트를 닫으면 실패로 보지 않고 내려받지도 않는다", async () => {
    device({ touch: true, canShare: true, share: () => Promise.reject(new DOMException("closed", "AbortError")) });
    await deliverImage(card, "fumineko-emoticon-05.png", "send");
    expect(clicked).toEqual([]);
  });

  it("AC-3 공유 시트가 열리지 못하면 바로 내려받는다", async () => {
    device({ touch: true, canShare: true, share: () => Promise.reject(new DOMException("no gesture", "NotAllowedError")) });
    await deliverImage(card, "fumineko-emoticon-06.png", "save");
    expect(clicked).toEqual([{ href: "blob:card", download: "fumineko-emoticon-06.png" }]);
  });
});
