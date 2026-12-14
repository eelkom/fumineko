import { describe, expect, it } from "vitest";
import { emptyYard, HEAD_WEAR, NECK_WEAR, profileSchema, YARD_THEMES, shownWear, updateProfile, wearInYard, type YardState } from "../src";
import { fixedDeps } from "./fixtures";

describe("꾸미기(wearInYard, shownWear)", () => {
  it("AC-1 머리와 목에 하나씩 입고, 같은 자리를 다시 고르면 바꿔 입는다", () => {
    let yard = wearInYard(emptyYard(), "head", "hat");
    yard = wearInYard(yard, "neck", "greenScarf");
    yard = wearInYard(yard, "head", "ribbon");
    expect(yard.wear).toEqual({ head: "ribbon", neck: "greenScarf" });
  });

  it("AC-1 없음을 고르면 그 자리만 벗고, 다 벗으면 입은 것 칸을 남기지 않는다", () => {
    const worn = wearInYard(wearInYard(emptyYard(), "head", "beret"), "neck", "scarf");
    expect(wearInYard(worn, "head", null).wear).toEqual({ neck: "scarf" });
    expect("wear" in wearInYard(wearInYard(worn, "head", null), "neck", null)).toBe(false);
  });

  it("AC-1 첫 벌은 머리 다섯과 목 둘이다", () => {
    expect([...HEAD_WEAR]).toEqual(["hat", "beret", "nightcap", "pin", "ribbon"]);
    expect([...NECK_WEAR]).toEqual(["scarf", "greenScarf"]);
  });

  it("AC-5 마당 테마는 눈 오는 마당과 벚꽃 마당이고, 고르면 옷과 함께 남으며 기본 마당은 그 자리를 비운다", () => {
    expect([...YARD_THEMES]).toEqual(["snow", "blossom"]);
    const dressed = wearInYard(wearInYard(emptyYard(), "head", "hat"), "yard", "snow");
    expect(dressed.wear).toEqual({ head: "hat", yard: "snow" });
    expect(wearInYard(dressed, "yard", null).wear).toEqual({ head: "hat" });
    expect(shownWear(dressed, true)).toEqual({ head: "hat", yard: "snow" });
    expect(shownWear(dressed, false)).toEqual({});
  });

  it("AC-3 단골이면 입은 것이 보이고, 단골이 아니면 보이지 않지만 지우지는 않는다", () => {
    const yard = wearInYard(emptyYard(), "head", "nightcap");
    expect(shownWear(yard, true)).toEqual({ head: "nightcap" });
    expect(shownWear(yard, false)).toEqual({});
    expect(yard.wear).toEqual({ head: "nightcap" });
    expect(shownWear(undefined, true)).toEqual({});
    expect(shownWear(wearInYard(yard, "neck", "scarf"), true)).toEqual({ head: "nightcap", neck: "scarf" });
  });
});

describe("AC-2 저장하는 입은 것", () => {
  const { deps } = fixedDeps(new Date(2026, 11, 14, 9));
  const yard: YardState = { ...emptyYard(), wear: { head: "pin", neck: "scarf" } };

  it("AC-2 입은 것이 있는 프로필이 스키마 검사를 통과하고 그대로 남는다", () => {
    const profile = updateProfile(undefined, { yard }, deps);
    expect(profileSchema.parse(profile)).toEqual(profile);
  });

  it("AC-2 모르는 옷 값은 프로필을 버리지 않고 그 자리만 비운다", () => {
    const p = { ...updateProfile(undefined, {}, deps), yard: { ...emptyYard(), wear: { head: "crown", neck: "scarf" } } };
    const parsed = profileSchema.safeParse(p);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.yard?.wear).toEqual({ neck: "scarf" });
  });

  it("AC-5 모르는 마당 테마 값도 프로필을 버리지 않고 그 자리만 비운다", () => {
    const p = { ...updateProfile(undefined, {}, deps), yard: { ...emptyYard(), wear: { yard: "rain", head: "hat" } } };
    const parsed = profileSchema.safeParse(p);
    expect(parsed.success).toBe(true);
    expect(parsed.data?.yard?.wear).toEqual({ head: "hat" });
    expect(profileSchema.parse({ ...p, yard: { ...emptyYard(), wear: { yard: "blossom" } } }).yard?.wear).toEqual({ yard: "blossom" });
  });
});
