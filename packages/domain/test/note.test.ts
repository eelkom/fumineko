import { describe, expect, it } from "vitest";
import { addDays, FIRST_NOTE, isFirstRecordDay, keptReplies, MILESTONES, NOTE_POOLS, NOTE_RECENT_EXCLUDE, isBigMilestone, noteFor, noteHistory, notePool, softDelete, type Mood } from "../src";
import { entry } from "./fixtures";

const comfort: readonly string[] = NOTE_POOLS.comfort;
const days = (from: string, n: number, mood: (i: number) => Mood) => Array.from({ length: n }, (_, i) => entry(addDays(from, i), mood(i)));

describe("AC-1 하루에 쪽지는 한 장이다", () => {
  it("AC-1 기록한 날마다 쪽지가 하나이고 기록하지 않은 날은 없다", () => {
    const entries = days("2026-11-01", 5, () => 4);
    const history = noteHistory(entries);
    expect([...history.keys()]).toEqual(entries.map((e) => e.localDate));
    expect(noteFor(entries, "2026-11-06")).toBeNull();
  });

  it("AC-1 같은 날 기록을 고쳐도 그날 쪽지는 한 장이고, 같은 풀 안에서 고치면 바뀌지 않는다", () => {
    const before = days("2026-11-01", 3, () => 2);
    const edited = before.map((e, i) => (i === 2 ? { ...e, mood: 1 as Mood, note: "고침", updatedAt: "2026-11-03T12:00:00.000Z" } : e));
    expect(noteHistory(edited).size).toBe(3);
    expect(noteFor(edited, "2026-11-03")).toBe(noteFor(before, "2026-11-03"));
  });

  it("AC-1 예시 기록과 지운 기록은 쪽지를 받지 않는다", () => {
    const sample = entry("2026-11-01", 4, { isSample: true });
    const gone = softDelete(entry("2026-11-02", 4), new Date("2026-11-02T10:00:00.000Z"));
    expect(noteHistory([sample, gone]).size).toBe(0);
  });

  it("AC-1 어느 기기에서 계산해도 같은 쪽지다(난수를 쓰지 않는다)", () => {
    const entries = days("2026-10-01", 30, (i) => ((i % 5) + 1) as Mood);
    expect([...noteHistory(entries)]).toEqual([...noteHistory([...entries].reverse())]);
  });
});

describe("AC-2 기분에 맞춘 쪽지", () => {
  it.each([1, 2, 3] as const)("AC-2 기분 %i인 날은 위로 풀에서만 고른다", (mood) => {
    expect(notePool(mood)).toEqual(NOTE_POOLS.comfort);
    // 첫날은 첫 편지 약속이라 둘째 날부터 본다
    for (const id of [...noteHistory(days("2026-01-01", 120, () => mood)).values()].slice(1)) expect(comfort).toContain(id);
  });

  it("AC-2 좋아와 최고야인 날은 함께 기뻐하는 쪽지도 나온다", () => {
    expect(notePool(4)).toEqual([...NOTE_POOLS.comfort, ...NOTE_POOLS.joy]);
    const ids = [...noteHistory(days("2026-01-01", 120, (i) => (i % 2 ? 4 : 5))).values()];
    expect(ids.some((id) => !comfort.includes(id))).toBe(true);
  });
});

describe("AC-3 최근에 받은 쪽지는 다시 나오지 않는다", () => {
  it("AC-3 제외 장수는 위로 풀보다 작다", () => {
    expect(NOTE_RECENT_EXCLUDE).toBeLessThan(NOTE_POOLS.comfort.length);
  });

  it.each([2, 5] as const)("AC-3 기분 %i로 매일 기록해도 최근 쪽지와 겹치지 않는다", (mood) => {
    const ids = [...noteHistory(days("2026-01-01", 90, () => mood)).values()];
    ids.forEach((id, i) => expect(ids.slice(Math.max(0, i - NOTE_RECENT_EXCLUDE), i), `${i}번째 날`).not.toContain(id));
  });

  it("AC-3 건너뛴 날이 있어도 기록한 날끼리 센다", () => {
    const entries = [0, 3, 4, 9, 10, 11, 20, 21, 30].map((d) => entry(addDays("2026-02-01", d), 3));
    const ids = [...noteHistory(entries).values()];
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("AC-5 작은 목표와 큰 목표", () => {
  it("AC-5 버스와 고래만 큰 목표다", () => {
    expect(MILESTONES.filter(isBigMilestone).map((m) => m.id)).toEqual(["bus", "whale"]);
  });
});

describe("첫날 첫 쪽지는 1년 뒤 배달 약속이다", () => {
  it("AC-1 처음 기록한 날의 쪽지는 첫 편지이고 다음 날부터는 보통 쪽지다", () => {
    const entries = days("2026-11-01", 3, () => 3);
    const history = noteHistory(entries);
    expect(history.get("2026-11-01")).toBe(FIRST_NOTE);
    expect(comfort).toContain(history.get("2026-11-02"));
    expect(comfort).toContain(history.get("2026-11-03"));
  });

  it("AC-1 같은 날 기록을 고쳐도 첫날 쪽지는 그대로이고, 예시와 지운 기록은 첫날로 치지 않는다", () => {
    const first = entry("2026-11-02", 2);
    const edited = { ...first, mood: 5 as Mood, note: "고침", updatedAt: "2026-11-02T12:00:00.000Z" };
    const sample = entry("2026-10-30", 4, { isSample: true });
    const gone = softDelete(entry("2026-10-31", 4), new Date("2026-10-31T10:00:00.000Z"));
    expect(noteFor([sample, gone, edited], "2026-11-02")).toBe(FIRST_NOTE);
  });

  it("AC-1 첫날이 약속이 되어도 둘째 날부터의 쪽지는 약속이 없을 때와 같다(지난 쪽지가 줄줄이 바뀌지 않는다)", () => {
    const rest = days("2026-11-02", 30, () => 2);
    const promised = noteHistory([entry("2026-11-01", 3), ...rest]);
    const plain = noteHistory([entry("2026-11-01", 1), ...rest]);
    expect(promised.get("2026-11-01")).toBe(FIRST_NOTE);
    expect(comfort).toContain(plain.get("2026-11-01"));
    for (const e of rest) expect(promised.get(e.localDate), e.localDate).toBe(plain.get(e.localDate));
  });

  it("AC-1 첫날 원래 기록과 고친 기록이 함께 있어도 그날 쪽지는 첫 편지다", () => {
    const first = entry("2026-11-01", 2);
    const edited = { ...first, id: "b", mood: 5 as Mood, createdAt: "2026-11-01T13:00:00.000Z", updatedAt: "2026-11-01T13:00:00.000Z" };
    expect(noteFor([first, edited], "2026-11-01")).toBe(FIRST_NOTE);
  });

  it("AC-2 첫 기록이 힘들어이고 1년 뒤 받기를 켜지 않았으면 약속하지 않고 위로 쪽지를 받는다", () => {
    expect(comfort).toContain(noteFor([entry("2026-11-01", 1)], "2026-11-01"));
    expect(noteFor([entry("2026-11-01", 1, { yearLetter: true })], "2026-11-01")).toBe(FIRST_NOTE);
  });

  it("AC-3 처음 기록한 날은 약속 쪽지가 아니어도 첫날이고, 예시와 지운 기록은 세지 않는다", () => {
    const sample = entry("2026-10-30", 4, { isSample: true });
    const hard = entry("2026-11-01", 1);
    expect(isFirstRecordDay([sample, hard, entry("2026-11-02", 4)], "2026-11-01")).toBe(true);
    expect(isFirstRecordDay([sample, hard, entry("2026-11-02", 4)], "2026-11-02")).toBe(false);
    expect(isFirstRecordDay([], "2026-11-01")).toBe(false);
  });

  it("AC-1 1년 배달을 끈 사람에게는 첫날 약속을 하지 않고, 둘째 날부터는 같다", () => {
    const rest = days("2026-11-02", 10, () => 4);
    const on = noteHistory([entry("2026-11-01", 3), ...rest]);
    const off = noteHistory([entry("2026-11-01", 3), ...rest], { promise: false });
    expect(on.get("2026-11-01")).toBe(FIRST_NOTE);
    expect(comfort).toContain(off.get("2026-11-01"));
    for (const e of rest) expect(off.get(e.localDate)).toBe(on.get(e.localDate));
    expect(noteFor([entry("2026-11-01", 3)], "2026-11-01", { promise: false })).not.toBe(FIRST_NOTE);
  });
});

describe("FR-NOTE-03 받은 답장", () => {
  it("AC-1 간직한 답장만 최근 날부터 그날 받은 답장과 날짜로 모인다", () => {
    const entries = [entry("2026-11-01", 4, { noteKept: true }), entry("2026-11-02", 3), entry("2026-11-03", 1, { noteKept: true })];
    const kept = keptReplies(entries);
    expect(kept.map((k) => k.date)).toEqual(["2026-11-03", "2026-11-01"]);
    // 첫날은 1년 배달 약속, 11-03(힘들어)은 위로 풀의 c13. 날짜 해시로 고른 그날 답장이 간직한 날에만 따라온다
    expect(kept.map((k) => k.noteId)).toEqual(["c13", "first"]);
  });

  it("AC-2 오래된 답장도 개수 제한 없이 모두 남는다", () => {
    const entries = days("2025-01-01", 400, () => 4).map((e) => ({ ...e, noteKept: true as const }));
    const kept = keptReplies(entries);
    expect(kept).toHaveLength(400);
    expect(kept.at(-1)?.date).toBe("2025-01-01");
  });

  it("AC-3 간직한 답장이 없으면 빈 목록이고, 예시와 지운 기록의 간직은 세지 않는다", () => {
    const sample = entry("2026-11-01", 4, { isSample: true, noteKept: true });
    const gone = softDelete(entry("2026-11-02", 4, { noteKept: true }), new Date("2026-11-02T10:00:00.000Z"));
    expect(keptReplies([sample, gone, entry("2026-11-03", 4)])).toEqual([]);
  });

  it("AC-1 1년 배달을 끈 사람은 첫날 답장도 약속이 아닌 그날 답장으로 모인다", () => {
    const entries = [entry("2026-11-01", 4, { noteKept: true })];
    expect(keptReplies(entries, { promise: false })[0]?.noteId).toBe("c03");
    expect(keptReplies(entries)[0]?.noteId).toBe("first");
  });
});
