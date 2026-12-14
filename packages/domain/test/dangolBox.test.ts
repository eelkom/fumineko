import { describe, expect, it } from "vitest";
import {
  boxOf,
  canPick,
  emptyYard,
  markPaid,
  profileSchema,
  receiveSeasonGift,
  seasonGiftOn,
  seeGift,
  shownWear,
  slotOf,
  unseenGift,
  updateProfile,
  wearInYard,
  type YardState,
} from "../src";
import { fixedDeps } from "./fixtures";

const dressed = (): YardState => {
  let yard = wearInYard(emptyYard(), "head", "nightcap");
  yard = wearInYard(yard, "head", "beret");
  yard = wearInYard(yard, "yard", "blossom");
  yard = wearInYard(yard, "neck", "scarf");
  return wearInYard(yard, "yard", "snow");
};

describe("단골 상자(boxOf)", () => {
  it("AC-7 단골일 때 골라 본 옷과 마당이 남고, 마지막에 입던 것이 머리, 목, 마당 순으로 앞에 오며 입던 것 표시가 붙는다", () => {
    expect(boxOf(dressed())).toEqual([
      { item: "beret", worn: true },
      { item: "scarf", worn: true },
      { item: "snow", worn: true },
      { item: "nightcap", worn: false },
      { item: "blossom", worn: false },
    ]);
  });

  it("AC-7 같은 것을 다시 골라도 한 번만 남고, 벗어도 상자에서 지우지 않는다", () => {
    const yard = wearInYard(wearInYard(dressed(), "head", "beret"), "head", null);
    expect(yard.tried).toEqual(["nightcap", "beret", "blossom", "scarf", "snow"]);
    expect(boxOf(yard)[0]).toEqual({ item: "scarf", worn: true });
    expect(boxOf(yard).find((b) => b.item === "beret")).toEqual({ item: "beret", worn: false });
  });

  it("AC-7 상자 칸은 옷과 마당이 들어가는 자리를 안다", () => {
    expect([slotOf("beret"), slotOf("greenScarf"), slotOf("blossom")]).toEqual(["head", "neck", "yard"]);
  });

  it("AC-7 골라 본 것이 없으면 상자는 비어 있고, 모르는 값(다른 판의 앱이 쓴 옷)은 상자에 보이지 않는다", () => {
    expect(boxOf(emptyYard())).toEqual([]);
    expect(boxOf(undefined)).toEqual([]);
    expect(boxOf({ ...emptyYard(), tried: ["crown", "pin"] })).toEqual([{ item: "pin", worn: false }]);
  });
});

describe("계절 선물", () => {
  it("AC-8 겨울(12월~2월)의 선물은 방울 모자, 노란 목도리, 눈 오는 마당이고, 12월의 해로 한 겨울을 센다", () => {
    expect(seasonGiftOn("2026-12-01")).toEqual({ key: "winter-2026", season: "winter", items: ["hat", "scarf", "snow"] });
    expect(seasonGiftOn("2027-02-28")?.key).toBe("winter-2026");
    expect(seasonGiftOn("2027-03-01")).toBeNull();
    expect(seasonGiftOn("2026-11-30")).toBeNull();
  });

  it("AC-8 단골인 동안 그 계절에 선물을 한 번 받고, 받은 선물은 한 번만 알린다", () => {
    const got = receiveSeasonGift(emptyYard(), "2026-12-14");
    expect(got.gifts).toEqual(["winter-2026"]);
    expect(receiveSeasonGift(got, "2027-01-10")).toBe(got);
    expect(receiveSeasonGift(emptyYard(), "2026-11-30")).toEqual(emptyYard());
    expect(unseenGift(got, "2026-12-14")).toEqual({ key: "winter-2026", season: "winter", items: ["hat", "scarf", "snow"] });
    const seen = seeGift(got, "winter-2026");
    expect(unseenGift(seen, "2026-12-15")).toBeNull();
    expect(seen).toEqual({ ...got, giftSeen: "winter-2026" });
    expect(unseenGift(emptyYard(), "2026-12-14")).toBeNull();
    // 지난 겨울에 받은 선물은 다음 계절에 알리지 않는다
    expect(unseenGift(got, "2027-03-02")).toBeNull();
  });

  it("AC-8 결제한 단골은 해지한 뒤에도 받은 계절 선물을 고르고 입힐 수 있고, 체험만 했으면 감춘다", () => {
    const worn = receiveSeasonGift(wearInYard(wearInYard(dressed(), "head", "hat"), "neck", "scarf"), "2026-12-14");
    expect(shownWear(worn, false)).toEqual({});
    expect(canPick(worn, false, "hat")).toBe(false);
    const paid = markPaid(worn);
    expect(paid.paid).toBe(true);
    expect(markPaid(paid)).toBe(paid);
    expect(shownWear(paid, false)).toEqual({ head: "hat", neck: "scarf", yard: "snow" });
    expect(canPick(paid, false, "snow")).toBe(true);
    expect(canPick(paid, false, "beret")).toBe(false);
    expect(canPick(emptyYard(), true, "beret")).toBe(true);
    // 선물을 받기 전에 결제했어도 받지 않은 선물은 없다
    expect(canPick(markPaid(emptyYard()), false, "hat")).toBe(false);
  });
});

describe("AC-7 AC-8 저장하는 상자와 선물", () => {
  const { deps } = fixedDeps(new Date(2026, 11, 14, 9));

  it("AC-7 골라 본 것, 받은 선물, 알린 선물, 결제한 적이 있는 프로필이 스키마 검사를 통과하고 그대로 남는다", () => {
    const yard = seeGift(markPaid(receiveSeasonGift(dressed(), "2026-12-14")), "winter-2026");
    const profile = updateProfile(undefined, { yard }, deps);
    expect(profileSchema.parse(profile)).toEqual(profile);
  });

  it("AC-7 AC-8 마당 상태가 없으면 상자도 선물도 없다", () => {
    expect(boxOf(undefined)).toEqual([]);
    expect(unseenGift(undefined, "2026-12-14")).toBeNull();
    expect(canPick(undefined, false, "hat")).toBe(false);
  });
});

