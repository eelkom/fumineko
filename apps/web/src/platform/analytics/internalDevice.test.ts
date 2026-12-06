import { describe, expect, it } from "vitest";
import { createInternalDevice, INTERNAL_KEY, withoutInternalParam, type DeviceMemory } from "./internalDevice";

/** 페이지를 새로 열어도 남는 기기의 기억 */
const memoryStore = (): DeviceMemory & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    recall: (key) => data.get(key) ?? null,
    remember: (key, value) => void data.set(key, value),
  };
};

/** 사생활 모드처럼 기억하지 못하는 기기. deviceMemory는 오류를 삼키고 null을 돌려준다 */
const blockedMemory: DeviceMemory = { recall: () => null, remember: () => {} };

/** 같은 기기에서 페이지를 새로 연다 */
const openPage = (memory: DeviceMemory, search: string) => {
  const device = createInternalDevice(memory);
  device.applyParam(search);
  return device;
};

describe("내 기기 표시", () => {
  it("AC-1 ?internal=1로 열면 켜진다", () => {
    const memory = memoryStore();
    expect(openPage(memory, "?internal=1").isInternal()).toBe(true);
    expect(memory.data.get(INTERNAL_KEY)).toBe("1");
  });

  it("AC-2 주소에 값이 없는 다음 방문에서도 켜져 있다", () => {
    const memory = memoryStore();
    openPage(memory, "?internal=1");
    expect(openPage(memory, "").isInternal()).toBe(true);
    expect(openPage(memory, "?utm_source=instagram").isInternal()).toBe(true);
  });

  it("AC-3 ?internal=0으로 열면 꺼지고 다음 방문에서도 꺼져 있다", () => {
    const memory = memoryStore();
    openPage(memory, "?internal=1");
    expect(openPage(memory, "?internal=0").isInternal()).toBe(false);
    expect(memory.data.get(INTERNAL_KEY)).toBe("0");
    expect(openPage(memory, "").isInternal()).toBe(false);
  });

  it("AC-4 기기에 기억하지 못해도 그 페이지 안에서는 켜지고, 다음 방문에는 남지 않는다", () => {
    expect(openPage(blockedMemory, "?internal=1").isInternal()).toBe(true);
    expect(openPage(blockedMemory, "").isInternal()).toBe(false);
  });

  it("AC-5 표시가 없는 방문은 꺼져 있고, 1과 0 밖의 값은 무시한다", () => {
    const memory = memoryStore();
    expect(openPage(memory, "").isInternal()).toBe(false);
    expect(openPage(memory, "?internal=true").isInternal()).toBe(false);
    openPage(memory, "?internal=1");
    expect(openPage(memory, "?internal=").isInternal()).toBe(true);
  });

  it("다른 탭에서 켜거나 끄면 이 탭도 기기의 기억을 따른다", () => {
    const memory = memoryStore();
    const tab = openPage(memory, "?internal=1");
    openPage(memory, "?internal=0");
    expect(tab.isInternal()).toBe(false);
    openPage(memory, "?internal=1");
    expect(tab.isInternal()).toBe(true);
  });

  it("읽은 값은 주소에서 떼고 다른 검색어와 해시는 둔다", () => {
    expect(withoutInternalParam("https://fumineko.com/ko/app?internal=1")).toBe("/ko/app");
    expect(withoutInternalParam("https://fumineko.com/ko/app?utm_source=ig&internal=0#top")).toBe("/ko/app?utm_source=ig#top");
    expect(withoutInternalParam("https://fumineko.com/ko/app?utm_source=ig")).toBeNull();
  });

  it("AC-6 운영자 계정 로그인으로 켜면 다음 방문에도 켜져 있다", () => {
    const memory = memoryStore();
    openPage(memory, "").markByAccount();
    expect(openPage(memory, "").isInternal()).toBe(true);
  });

  it("AC-3 ?internal=0으로 끈 브라우저는 운영자 계정으로 로그인해도 다시 켜지지 않는다", () => {
    const memory = memoryStore();
    const page = openPage(memory, "?internal=0");
    page.markByAccount();
    expect(page.isInternal()).toBe(false);
    expect(openPage(memory, "").isInternal()).toBe(false);
    openPage(memory, "?internal=1");
    expect(openPage(memory, "").isInternal()).toBe(true);
  });

  it("AC-6 기기에 기억하지 못해도 로그인한 그 페이지 안에서는 켜진다", () => {
    const page = openPage(blockedMemory, "");
    page.markByAccount();
    expect(page.isInternal()).toBe(true);
  });
});
