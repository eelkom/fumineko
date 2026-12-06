import { describe, expect, it } from "vitest";
import { createFirstTouchMemory } from "./firstTouch";

const memory = (initial: Record<string, string> = {}) => {
  const store = new Map(Object.entries(initial));
  return { store, recall: (key: string) => store.get(key) ?? null, remember: (key: string, value: string) => void store.set(key, value) };
};

describe("AC-4 처음 채널을 그 브라우저에 남긴다", () => {
  it("AC-4 처음 남긴 값을 다시 읽고, 다음 방문의 채널로 덮지 않는다", () => {
    const device = memory();
    const first = createFirstTouchMemory(device);
    expect(first.load()).toBeNull();
    first.keep({ channel: "instagram", creative: "a" }, "note");
    first.keep({ channel: "search", creative: "none" }, "app");
    expect(createFirstTouchMemory(device).load()).toEqual({ first_channel: "instagram", first_creative: "a", first_page: "note" });
  });

  it("AC-6 목록 밖으로 고쳐 쓰인 값이나 깨진 값은 읽지 않고, 그때는 새로 남길 수 있다", () => {
    for (const raw of ['{"first_channel":"kim@example.com","first_creative":"a"}', "not json", '"instagram"']) {
      const device = memory({ "first-touch": raw });
      const first = createFirstTouchMemory(device);
      expect(first.load()).toBeNull();
      first.keep({ channel: "kakao", creative: "none" }, "app");
      expect(first.load()).toEqual({ first_channel: "kakao", first_creative: "none", first_page: "app" });
    }
  });

  it("AC-4 처음 페이지를 남기기 전의 값은 앱에서 처음 연 것으로 읽는다", () => {
    const device = memory({ "first-touch": '{"first_channel":"search","first_creative":"none"}' });
    expect(createFirstTouchMemory(device).load()).toEqual({ first_channel: "search", first_creative: "none", first_page: "app" });
  });
});
