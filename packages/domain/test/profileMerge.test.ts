import { describe, expect, it } from "vitest";
import { emptyYard, mergeProfile, pulledProfiles, setNotesEnabled, softDelete, updateProfile, type Profile } from "../src";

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
});
