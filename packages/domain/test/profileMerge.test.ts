import { describe, expect, it } from "vitest";
import { emptyYard, joinedProfile, markPaid, mergeProfile, openYard, pulledProfiles, wearInYard, yardAction, setNotesEnabled, softDelete, updateProfile, type Profile } from "../src";

const at = (iso: string) => ({ now: () => new Date(iso) });
const T0 = "2026-12-10T00:00:00.000Z";
const T1 = "2026-12-11T09:00:00.000Z";
const T2 = "2026-12-11T10:00:00.000Z";

/** 두 기기가 함께 쓰는 프로필: 12-10에 만들고 마당을 연 상태 */
const base = (): Profile => updateProfile(undefined, { yard: { ...emptyYard(), lastOpenedOn: "2026-12-10" } }, at(T0));

describe("프로필 고친 시각을 칸마다 남긴다", () => {
  it("마당만 바꾸면 마당의 고친 시각만 새로 남고 설정 고친 시각은 그대로다", () => {
    const p = updateProfile(base(), { yard: { ...emptyYard(), cells: 1 } }, at(T1));
    expect(p.yard?.at).toBe(T1);
    expect(p.settingsAt).toBe(T0);
    expect(p.updatedAt).toBe(T1);
  });

  it("마당 밖 칸을 바꾸면 설정 고친 시각만 새로 남는다. 켜기처럼 칸을 지우는 고치기도 같다", () => {
    const off = setNotesEnabled(base(), false, at(T1));
    expect(off.settingsAt).toBe(T1);
    expect(off.yard?.at).toBe(T0);
    const on = setNotesEnabled(off, true, at(T2));
    expect(on.settingsAt).toBe(T2);
  });

  it("마당과 다른 칸을 함께 바꾸면 두 시각이 모두 새로 남는다", () => {
    const p = updateProfile(base(), { yard: { ...emptyYard(), cells: 1 }, restedOn: "2026-12-11" }, at(T1));
    expect([p.settingsAt, p.yard?.at]).toEqual([T1, T1]);
  });

  it("처음 만드는 프로필은 두 시각이 만든 시각이다", () => {
    const p = base();
    expect([p.settingsAt, p.yard?.at, p.updatedAt]).toEqual([T0, T0, T0]);
  });
});

describe("두 기기의 프로필 합치기", () => {
  it("한 기기는 마당을, 다른 기기는 설정을 바꿨으면 둘 다 남고, 고친 시각은 둘보다 늦어 서버가 받는다", () => {
    const yardDevice = updateProfile(base(), { yard: { ...emptyYard(), lastOpenedOn: "2026-12-11", cells: 3 } }, at(T2));
    const restDevice = updateProfile(base(), { restedOn: "2026-12-11" }, at(T1));
    const merged = mergeProfile(yardDevice, restDevice);
    expect(merged.restedOn).toBe("2026-12-11");
    expect(merged.yard?.cells).toBe(3);
    expect(merged.settingsAt).toBe(T1);
    expect(merged.yard?.at).toBe(T2);
    expect(Date.parse(merged.updatedAt)).toBeGreaterThan(Date.parse(T2));
    expect(mergeProfile(restDevice, yardDevice)).toEqual(merged);
  });

  it("한쪽이 두 칸 모두 늦으면 그쪽을 그대로 쓴다", () => {
    const older = base();
    const newer = updateProfile(updateProfile(older, { restedOn: "2026-12-11" }, at(T1)), { yard: { ...emptyYard(), cells: 2 } }, at(T2));
    expect(mergeProfile(older, newer)).toBe(newer);
    expect(mergeProfile(newer, older)).toBe(newer);
  });

  it("같은 칸을 두 기기가 바꿨으면 늦게 고친 쪽이 남는다", () => {
    const a = updateProfile(base(), { yard: { ...emptyYard(), cells: 1 } }, at(T1));
    const b = updateProfile(base(), { yard: { ...emptyYard(), cells: 4 } }, at(T2));
    expect(mergeProfile(a, b)).toBe(b);
    expect(mergeProfile(b, a)).toBe(b);
  });

  it("마당은 레코드 고친 시각이 아니라 마당 고친 시각으로 고른다", () => {
    const T3 = "2026-12-11T11:00:00.000Z";
    const yardEarlyThenSettings = updateProfile(updateProfile(base(), { yard: { ...emptyYard(), cells: 1 } }, at(T1)), { notesOff: true }, at(T3));
    const yardLater = updateProfile(base(), { yard: { ...emptyYard(), cells: 4 } }, at(T2));
    const merged = mergeProfile(yardEarlyThenSettings, yardLater);
    expect(merged.yard?.cells).toBe(4);
    expect(merged.notesOff).toBe(true);
  });

  it("칸 시각도 레코드 고친 시각도 같으면 b(서버에서 받은 쪽)를 따른다", () => {
    const a = updateProfile(base(), { restedOn: "2026-12-11" }, at(T1));
    const b = updateProfile(base(), { restedOn: "2026-12-10" }, at(T1));
    expect(mergeProfile(a, b)).toBe(b);
    expect(mergeProfile(b, a)).toBe(a);
  });

  it("마당이 없는 쪽과 합치면 마당이 있는 쪽의 마당이 남는다", () => {
    const noYard = updateProfile(undefined, { restedOn: "2026-12-11" }, at(T2));
    const withYard = updateProfile(base(), { yard: { ...emptyYard(), cells: 2 } }, at(T1));
    const merged = mergeProfile(noYard, withYard);
    expect(merged.restedOn).toBe("2026-12-11");
    expect(merged.yard?.cells).toBe(2);
  });

  it("칸별 시각이 없는 옛 프로필은 고친 시각을 그 칸의 시각으로 본다", () => {
    const { settingsAt: _s, ...legacy } = updateProfile(undefined, { notesOff: true }, at(T1));
    const yardOnly = updateProfile(base(), { yard: { ...emptyYard(), cells: 2 } }, at(T2));
    const merged = mergeProfile(legacy, yardOnly);
    expect(merged.notesOff).toBe(true);
    expect(merged.yard?.cells).toBe(2);
  });

  it("지운 프로필이 끼면 칸을 나누지 않고 레코드 단위로 고른다", () => {
    const gone = softDelete(base(), new Date(T2));
    const alive = updateProfile(base(), { yard: { ...emptyYard(), cells: 2 } }, at(T1));
    expect(mergeProfile(alive, gone)).toBe(gone);
    expect(mergeProfile(gone, alive)).toBe(gone);
    const aliveSameTime = updateProfile(base(), { restedOn: "2026-12-11" }, at(T2));
    expect(mergeProfile(gone, aliveSameTime)).toBe(aliveSameTime);
  });
});

describe("받은 프로필", () => {
  it("기기 프로필과 칸별로 합친 값이 기기와 다를 때만 돌려준다", () => {
    const mine = updateProfile(base(), { yard: { ...emptyYard(), cells: 3 } }, at(T2));
    const theirs = updateProfile(base(), { restedOn: "2026-12-11" }, at(T1));
    const [merged] = pulledProfiles([mine], [theirs]);
    expect(merged?.restedOn).toBe("2026-12-11");
    expect(merged?.yard?.cells).toBe(3);
    expect(pulledProfiles([merged!], [theirs])).toEqual([]);
    expect(pulledProfiles([mine], [mine])).toEqual([]);
  });

  it("기기에 없는 프로필은 받은 그대로 쓴다", () => {
    const theirs = base();
    expect(pulledProfiles([], [theirs])).toEqual([theirs]);
  });
});

describe("한 번만 오는 안내 표시는 어느 기기에서 남겼든 합친 뒤에도 남는다", () => {
  const marked = updateProfile(base(), { appInviteOn: "2026-12-11", dangolNudgeOn: "2026-12-11", dangolNudgeClosed: true }, at(T1));
  const laterSettings = setNotesEnabled(base(), false, at(T2));

  it("AC-9 앱 안내를 본 기기보다 설정을 늦게 고친 기기가 이겨도 안내 표시와 단골 카드 표시는 남는다", () => {
    for (const [a, b] of [[marked, laterSettings], [laterSettings, marked]] as const) {
      const merged = mergeProfile(a, b);
      expect(merged.notesOff).toBe(true);
      expect(merged.appInviteOn).toBe("2026-12-11");
      expect(merged.dangolNudgeOn).toBe("2026-12-11");
      expect(merged.dangolNudgeClosed).toBe(true);
      expect(Date.parse(merged.updatedAt)).toBeGreaterThan(Date.parse(T2));
    }
  });

  it("AC-7 첫 친구 방문 다음 날의 권유를 받은 기기가 있으면 합친 뒤에도 남아 다시 권하지 않는다", () => {
    const offered = updateProfile(base(), { friendOfferOn: "2026-12-08" }, at(T1));
    for (const [a, b] of [[offered, laterSettings], [laterSettings, offered]] as const) {
      expect(mergeProfile(a, b).friendOfferOn).toBe("2026-12-08");
    }
  });

  it("AC-8 두 기기가 다른 날 카드를 받았으면 먼저 온 날을 남겨 다시 보이지 않는다", () => {
    const first = updateProfile(base(), { dangolNudgeOn: "2026-12-11" }, at(T1));
    const second = updateProfile(base(), { dangolNudgeOn: "2026-12-12" }, at(T2));
    expect(mergeProfile(first, second).dangolNudgeOn).toBe("2026-12-11");
    expect(mergeProfile(second, first).dangolNudgeOn).toBe("2026-12-11");
  });

  it("표시가 같으면 이긴 쪽을 그대로 돌려주고, 받은 판이 기기와 같으면 쓸 것이 없다", () => {
    const same = updateProfile(marked, { notesOff: true }, at(T2));
    expect(mergeProfile(marked, same)).toBe(same);
    expect(pulledProfiles([same], [marked])).toEqual([]);
  });

  it("지운 프로필은 표시를 합치지 않는다", () => {
    const gone = softDelete(laterSettings, new Date(T2));
    expect(mergeProfile(marked, gone)).toBe(gone);
  });

  it("AC-7 AC-8 늦게 연 기기의 마당이 이겨도 단골 상자, 받은 계절 선물, 결제한 적은 두 기기 것을 합쳐 남긴다", () => {
    const paidPhone = updateProfile(base(), { yard: { ...emptyYard(), tried: ["beret", "snow"], gifts: ["winter-2026"], giftSeen: "winter-2026", paid: true } }, at(T1));
    const laterWeb = updateProfile(base(), { yard: { ...emptyYard(), lastOpenedOn: "2026-12-12", tried: ["nightcap", "beret"] } }, at(T2));
    for (const merged of [mergeProfile(paidPhone, laterWeb), mergeProfile(laterWeb, paidPhone)]) {
      expect(merged.yard).toMatchObject({ lastOpenedOn: "2026-12-12", tried: ["nightcap", "beret", "snow"], gifts: ["winter-2026"], giftSeen: "winter-2026", paid: true });
    }
  });

  it.each([
    ["단골 상자", { tried: ["beret"] }, { tried: ["beret"] }],
    ["받은 계절 선물", { gifts: ["winter-2026"] }, { gifts: ["winter-2026"] }],
    ["알린 선물", { giftSeen: "winter-2026" }, { giftSeen: "winter-2026" }],
    ["결제한 적", { paid: true }, { paid: true }],
  ])("AC-7 AC-8 일찍 고친 기기에만 있는 %s도 남긴다", (_name, early, kept) => {
    const a = updateProfile(base(), { yard: { ...emptyYard(), ...early } }, at(T1));
    const b = updateProfile(base(), { yard: { ...emptyYard(), cells: 3 } }, at(T2));
    for (const merged of [mergeProfile(a, b), mergeProfile(b, a)]) {
      expect(merged.yard).toMatchObject({ cells: 3, ...kept });
      // 어느 쪽도 결제한 적이 없으면 결제한 적을 만들지 않는다
      expect(merged.yard?.paid).toBe("paid" in kept ? true : undefined);
    }
  });

  it("AC-8 늦게 고친 기기에 결제한 적이 있으면 진 쪽에 없어도 남는다", () => {
    const early = updateProfile(base(), { yard: { ...emptyYard(), tried: ["beret"] } }, at(T1));
    const late = updateProfile(base(), { yard: { ...emptyYard(), cells: 3, paid: true } }, at(T2));
    expect(mergeProfile(early, late).yard).toMatchObject({ cells: 3, paid: true, tried: ["beret"] });
  });

  it("AC-8 두 기기 모두 결제한 적이 있고 나머지가 같으면 늦은 쪽을 새 판 없이 그대로 고른다", () => {
    const yard = { ...emptyYard(), tried: ["beret"], gifts: ["winter-2026"], giftSeen: "winter-2026", paid: true };
    const early = updateProfile(base(), { yard: { ...yard, cells: 1 } }, at(T1));
    const late = updateProfile(base(), { yard: { ...yard, cells: 2 } }, at(T2));
    expect(mergeProfile(early, late)).toBe(late);
    expect(mergeProfile(late, early)).toBe(late);
  });

  it("AC-7 두 기기 모두 상자와 선물이 없으면 늦은 쪽 마당을 그대로 고른다", () => {
    const early = updateProfile(base(), { yard: { ...emptyYard(), cells: 1 } }, at(T1));
    const late = updateProfile(base(), { yard: { ...emptyYard(), cells: 2 } }, at(T2));
    expect(mergeProfile(early, late)).toBe(late);
  });
});


describe("처음 계정에 붙는 기기의 프로필", () => {
  const account = (): Profile => updateProfile(base(), { yard: wearInYard(wearInYard(emptyYard(), "head", "beret"), "neck", "scarf") }, at(T1));
  /** 로그인 전에 결제하고 꾸민 새 기기. 계정보다 늦게 고쳤다 */
  const device = (): Profile => updateProfile(undefined, { yard: markPaid({ ...wearInYard(emptyYard(), "head", "ribbon"), gifts: ["winter-2026"] }) }, at(T2));

  it("#550 계정의 마당을 따르되 기기에서 골라 본 단골 상자, 받은 선물, 결제한 적은 더하고, 서버가 받게 고친 시각을 늦춘다", () => {
    const joined = joinedProfile(account(), device());
    expect(joined.yard?.wear).toEqual({ head: "beret", neck: "scarf" });
    expect(joined.yard?.tried).toEqual(["beret", "scarf", "ribbon"]);
    expect(joined.yard?.gifts).toEqual(["winter-2026"]);
    expect(joined.yard?.paid).toBe(true);
    expect(joined.character).toBe(account().character);
    expect(Date.parse(joined.updatedAt)).toBeGreaterThan(Date.parse(T2));
  });

  it("#550 기기에 더할 것이 없으면 계정 프로필을 그대로 받는다", () => {
    const acc = account();
    expect(joinedProfile(acc, base())).toBe(acc);
    expect(joinedProfile(acc, undefined)).toBe(acc);
  });

  it("#550 계정에 마당이 없으면 기기의 마당을 남긴다", () => {
    const acc = updateProfile(undefined, { restedOn: "2026-12-10" }, at(T1));
    const joined = joinedProfile(acc, device());
    expect(joined.restedOn).toBe("2026-12-10");
    expect(joined.yard).toEqual(device().yard);
    expect(Date.parse(joined.updatedAt)).toBeGreaterThan(Date.parse(T2));
  });

  it("#550 계정 프로필이 지워졌으면 기기 것을 더하지 않는다", () => {
    const gone = softDelete(account(), new Date(T1));
    expect(joinedProfile(gone, device())).toBe(gone);
  });
});

describe("마음과 만난 친구는 합쳐도 줄지 않는다", () => {
  /** 3칸이 찬 마음 4단계(표시로는 level 3)와 막 2단계가 된 마음 */
  const high = { ...emptyYard(), cells: 18, level: 3 };
  const low = { ...emptyYard(), cells: 5, level: 1 };
  const withYard = (yard: Profile["yard"], iso: string) => updateProfile(base(), { yard }, at(iso));

  it("AC-1 늦게 고친 기기의 마음이 더 낮아도 더 많이 찬 쪽의 단계와 칸이 남는다", () => {
    const early = withYard(high, T1);
    const late = withYard({ ...low, lastOpenedOn: "2026-12-12" }, T2);
    for (const merged of [mergeProfile(early, late), mergeProfile(late, early)]) {
      expect(merged.yard).toMatchObject({ cells: 18, level: 3, faded: 0, lastOpenedOn: "2026-12-12" });
      expect(Date.parse(merged.updatedAt)).toBeGreaterThan(Date.parse(T2));
      expect(pulledProfiles([merged], [late])).toEqual([]);
    }
  });

  it("AC-1 로그인하는 기기의 마음이 계정보다 높으면 기기의 단계와 칸이 남고, 낮으면 계정 것을 그대로 받는다", () => {
    const joined = joinedProfile(withYard(low, T1), withYard(high, T2));
    expect(joined.yard).toMatchObject({ cells: 18, level: 3 });
    expect(Date.parse(joined.updatedAt)).toBeGreaterThan(Date.parse(T2));
    const account = withYard(high, T1);
    expect(joinedProfile(account, withYard(low, T2))).toBe(account);
  });

  it("AC-1 같은 단계여도 칸이 더 찬 쪽이 남는다", () => {
    const merged = mergeProfile(withYard({ ...low, cells: 8 }, T1), withYard({ ...low, cells: 6 }, T2));
    expect(merged.yard).toMatchObject({ cells: 8, level: 1 });
  });

  it("AC-1 흐려진 칸도 한 번 찬 칸으로 세어, 늦은 쪽에서 흐려진 칸이 되살아나지 않는다", () => {
    const before = withYard({ ...low, cells: 8 }, T1);
    const faded = withYard({ ...low, cells: 6, faded: 2, sulky: true }, T2);
    expect(mergeProfile(before, faded)).toBe(faded);
    expect(mergeProfile(faded, before)).toBe(faded);
    const higher = mergeProfile(withYard({ ...low, cells: 7, faded: 2 }, T1), withYard({ ...low, cells: 8 }, T2));
    expect(higher.yard).toMatchObject({ cells: 7, faded: 2, level: 1 });
  });

  it("AC-1 오래 쉰 계정에 날마다 쓰던 기기로 로그인하면, 그날 마당을 다시 열어도 남긴 칸이 흐려지지 않는다", () => {
    const account = withYard({ ...low, lastOpenedOn: "2026-11-15", sulky: true, leaves: 3, unreadLetters: 2 }, T1);
    const device = withYard({ ...high, lastOpenedOn: "2026-12-15", leaves: 1 }, T2);
    const yard = joinedProfile(account, device).yard!;
    expect(yard).toMatchObject({ cells: 18, lastOpenedOn: "2026-12-15", leaves: 1, unreadLetters: 0 });
    expect(yard).not.toHaveProperty("sulky");
    expect(openYard(yard, "2026-12-15")).toMatchObject({ cells: 18, level: 3, faded: 0, leaves: 1 });
  });

  it("AC-1 마음을 남긴 기기가 더 일찍 열었으면 마당을 연 날과 비운 흔적은 늦게 연 쪽을 따른다", () => {
    const early = withYard({ ...high, lastOpenedOn: "2026-12-10", leaves: 4 }, T1);
    const late = withYard({ ...low, lastOpenedOn: "2026-12-15", sulky: true, leaves: 2, unreadLetters: 1 }, T2);
    expect(mergeProfile(early, late).yard).toMatchObject({ cells: 18, lastOpenedOn: "2026-12-15", sulky: true, leaves: 2, unreadLetters: 1 });
  });

  it("AC-1 마음을 남긴 기기가 더 늦게 열었으면 시무룩도 따르고, 같은 날 열었으면 늦게 고친 쪽의 흔적을 둔다", () => {
    const sulkyDevice = withYard({ ...high, lastOpenedOn: "2026-12-15", sulky: true, leaves: 3 }, T1);
    const older = withYard({ ...low, lastOpenedOn: "2026-12-12" }, T2);
    expect(mergeProfile(sulkyDevice, older).yard).toMatchObject({ cells: 18, sulky: true, leaves: 3 });
    const swept = mergeProfile(sulkyDevice, withYard({ ...low, lastOpenedOn: "2026-12-15" }, T2)).yard!;
    expect(swept).toMatchObject({ cells: 18, leaves: 0 });
    expect(swept).not.toHaveProperty("sulky");
  });

  it("AC-1 마음을 남기면 그날 이미 센 일도 함께 남아 같은 일로 칸이 또 차지 않는다", () => {
    const today = "2026-12-15";
    const opened = openYard({ ...low, cells: 6, lastOpenedOn: "2026-12-14" }, today);
    const done = yardAction(yardAction(opened, "envelope", today), "pet", today);
    expect(done.cells).toBe(7);
    const merged = mergeProfile(withYard(done, T1), withYard(opened, T2)).yard!;
    expect(yardAction(yardAction(merged, "envelope", today), "pet", today).cells).toBe(7);
    // 남긴 마음에 센 일이 없으면 진 마음이 센 일은 따라오지 않는다
    const fresh = mergeProfile(withYard(high, T1), withYard(done, T2)).yard!;
    expect(fresh).not.toHaveProperty("dayOn");
    expect(fresh).not.toHaveProperty("dayDone");
  });

  it("AC-2 만난 친구는 두 쪽을 합쳐 남긴다", () => {
    const early = withYard({ ...emptyYard(), friendsMet: ["soba", "pote"] }, T1);
    const late = withYard({ ...emptyYard(), cells: 1, friendsMet: ["soba"] }, T2);
    for (const merged of [mergeProfile(early, late), mergeProfile(late, early), joinedProfile(late, early)]) {
      expect(merged.yard).toMatchObject({ cells: 1, friendsMet: ["soba", "pote"] });
    }
  });
});
