import { describe, expect, it } from "vitest";
import { dayCells, FIRST_NOTE, isRestingToday, NEW_MONTH_NOTE, noteHistory, profileSchema, restToday, softDelete, unrestToday, type Profile } from "../src";
import { entry, fixedDeps } from "./fixtures";

const TODAY = "2026-11-27";

describe("AC-1 오늘은 쉬기", () => {
  it("AC-1 누르면 프로필에 그날이 남고, 프로필 모양은 그대로 검사를 통과한다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 27, 21));
    const rested = restToday(undefined, TODAY, deps);
    expect(rested.restedOn).toBe(TODAY);
    expect(profileSchema.parse(rested)).toMatchObject({ restedOn: TODAY });
  });

  it("AC-1 쉬기를 누른 오늘은 기록이 없으면 쉬는 날이다. 다른 날 누른 것은 오늘과 상관없다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 27, 21));
    const profiles: Profile[] = [restToday(undefined, TODAY, deps)];
    expect(isRestingToday(profiles, [], TODAY)).toBe(true);
    expect(isRestingToday(profiles, [], "2026-11-28")).toBe(false);
    expect(isRestingToday([], [], TODAY)).toBe(false);
  });

  it("AC-1 오늘 기록이 예시나 지운 것뿐이거나 다른 날 기록만 있으면 쉬는 날 그대로다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 27, 21));
    const profiles: Profile[] = [restToday(undefined, TODAY, deps)];
    expect(isRestingToday(profiles, [entry(TODAY, 4, { isSample: true })], TODAY)).toBe(true);
    expect(isRestingToday(profiles, [softDelete(entry(TODAY, 4), new Date(2026, 10, 27, 22))], TODAY)).toBe(true);
    expect(isRestingToday(profiles, [entry("2026-11-26", 4)], TODAY)).toBe(true);
  });

  it("AC-1 달력과 7일 줄에서 쉬기를 누른 오늘은 쉬는 날 칸이다", () => {
    const data = { entries: [entry("2026-11-20")], segments: [], timers: [] };
    expect(dayCells([TODAY], data, TODAY)[0]?.state).toBe("today");
    expect(dayCells([TODAY], { ...data, restedOn: TODAY }, TODAY)[0]?.state).toBe("rested");
  });
});

describe("AC-2 같은 날 마음이 바뀌면 그대로 기록한다", () => {
  it("AC-2 쉬기를 누른 뒤 기록하면 그날은 기록한 날이다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 27, 21));
    const profiles = [restToday(undefined, TODAY, deps)];
    const entries = [entry(TODAY, 4)];
    expect(isRestingToday(profiles, entries, TODAY)).toBe(false);
    expect(dayCells([TODAY], { entries, segments: [], timers: [], restedOn: TODAY }, TODAY)[0]?.state).toBe("recorded");
  });

  it("AC-2 기록하기를 누르면 쉬기를 거둔다", () => {
    const { deps } = fixedDeps(new Date(2026, 10, 27, 21));
    const back = unrestToday(restToday(undefined, TODAY, deps), deps);
    expect(back).not.toHaveProperty("restedOn");
  });
});

describe("AC-3 달이 바뀐 첫날 첫 쪽지", () => {
  it("AC-3 새 달에 처음 기록한 날이 좋아·최고야면 새 달 쪽지이고, 그 달 둘째 기록부터는 보통 쪽지다", () => {
    const notes = noteHistory([entry("2026-12-30", 3), entry("2027-01-02", 4), entry("2027-01-03", 5)]);
    expect(notes.get("2026-12-30")).toBe(FIRST_NOTE);
    expect(notes.get("2027-01-02")).toBe(NEW_MONTH_NOTE);
    expect(notes.get("2027-01-03")).not.toBe(NEW_MONTH_NOTE);
  });

  it("AC-3 기분 1~3인 날은 새 달 첫 기록이어도 위로 쪽지다", () => {
    const notes = noteHistory([entry("2026-12-30", 4), entry("2027-01-02", 1), entry("2027-02-03", 3)]);
    expect(notes.get("2027-01-02")).not.toBe(NEW_MONTH_NOTE);
    expect(notes.get("2027-02-03")).not.toBe(NEW_MONTH_NOTE);
  });

  it("AC-3 새 달 쪽지를 건네기 전 날짜(2026년 11월까지)에 받은 쪽지는 바뀌지 않는다", () => {
    const notes = noteHistory([entry("2026-10-30", 4), entry("2026-11-02", 4)]);
    expect(notes.get("2026-11-02")).not.toBe(NEW_MONTH_NOTE);
  });

  it("AC-3 처음 기록한 날이 1일이어도 첫 편지 약속이 먼저다", () => {
    const notes = noteHistory([entry("2026-12-01", 5)]);
    expect(notes.get("2026-12-01")).toBe(FIRST_NOTE);
  });
});
