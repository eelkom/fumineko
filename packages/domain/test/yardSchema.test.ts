import { describe, expect, it } from "vitest";
import { profileSchema, updateProfile, type YardState } from "../src";
import { fixedDeps } from "./fixtures";

const yard: YardState = {
  lastOpenedOn: "2026-12-10",
  cells: 7,
  level: 1,
  faded: 1,
  dayOn: "2026-12-10",
  dayDone: ["envelope", "lightsOff"],
  lightsOffOn: "2026-12-10",
  sulky: true,
  leaves: 5,
  unreadLetters: 3,
  friendsMet: ["soba"],
  nickname: "콩이",
};

describe("AC-8 저장하는 마당 값", () => {
  const { deps } = fixedDeps(new Date(2026, 11, 10, 9));

  it("AC-8 마당 값이 있는 프로필이 스키마 검사를 통과하고 그대로 남는다", () => {
    const profile = updateProfile(undefined, { yard }, deps);
    expect(profileSchema.parse(profile)).toEqual(profile);
  });

  it("AC-8 마당 값이 없는 옛 프로필도 그대로 읽힌다", () => {
    const old = updateProfile(undefined, {}, deps);
    expect(profileSchema.parse(old)).toEqual(old);
  });

  it("AC-8 한도를 넘는 수는 프로필을 버리지 않고 받는다(한도는 규칙이 지킨다)", () => {
    const p = { ...updateProfile(undefined, {}, deps), yard: { ...yard, faded: 3, leaves: 9, unreadLetters: 4 } };
    expect(profileSchema.safeParse(p).success).toBe(true);
  });

  it("AC-8 칸 수가 음수이거나 정수가 아니거나 모르는 친구와 일, 빈 애칭이면 받지 않는다", () => {
    const bads: object[] = [{ cells: -1 }, { faded: -1 }, { level: 1.5 }, { friendsMet: ["fumi"] }, { dayDone: ["play"] }, { nickname: "" }, { nickname: "가".repeat(21) }];
    for (const bad of bads) {
      const p = { ...updateProfile(undefined, {}, deps), yard: { ...yard, ...bad } };
      expect(profileSchema.safeParse(p).success, JSON.stringify(bad)).toBe(false);
    }
  });
});
