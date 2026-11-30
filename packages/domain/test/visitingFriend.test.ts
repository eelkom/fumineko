import { describe, expect, it } from "vitest";
import { dayCells, noteFor, visitingFriend, softDelete } from "../src";
import { entry, segment } from "./fixtures";

// 전날까지 받은 마디 n개. 오늘 친구는 n + 1(오늘 기록 마디)로 정해진다
const segs = (n: number, date = "2026-11-25") => Array.from({ length: n }, () => segment(date));

describe("AC-2 친구 흔적은 하루에 하나, 정해진 규칙으로 남는다", () => {
  it("AC-2 오늘 기록한 뒤에만 남고, 기록 전에는 없다", () => {
    expect(visitingFriend({ entries: [], segments: segs(3), character: "fumi" }, "2026-11-26")).toBeNull();
    expect(visitingFriend({ entries: [entry("2026-11-26", 4)], segments: segs(3), character: "fumi" }, "2026-11-26")).not.toBeNull();
  });

  it("AC-2 오늘까지 받은 마디 수로 소바, 포테, 유즈를 차례로 고른다(예시와 지운 마디, 내일 마디는 세지 않는다)", () => {
    const today = [entry("2026-11-26", 4)];
    expect(visitingFriend({ entries: today, segments: segs(2), character: "fumi" }, "2026-11-26")).toBe("soba");
    expect(visitingFriend({ entries: today, segments: segs(3), character: "fumi" }, "2026-11-26")).toBe("pote");
    expect(visitingFriend({ entries: today, segments: segs(4), character: "fumi" }, "2026-11-26")).toBe("yuzu");
    // 섞인 마디 하나하나가 세어지면 소바가 포테로 바뀐다
    for (const noise of [segment("2026-11-25", { isSample: true }), softDelete(segment("2026-11-25"), new Date("2026-11-25T10:00:00.000Z")), segment("2026-11-27")])
      expect(visitingFriend({ entries: today, segments: [...segs(2), noise], character: "fumi" }, "2026-11-26")).toBe("soba");
  });

  it("AC-2 함께 지내는 친구는 자기 흔적을 남기지 않는다", () => {
    const today = [entry("2026-11-26", 4)];
    const picks = [2, 3, 4, 5].map((n) => visitingFriend({ entries: today, segments: segs(n), character: "pote" }, "2026-11-26"));
    expect(picks).toEqual(["yuzu", "soba", "yuzu", "soba"]);
  });

  it("AC-2 예시 기록만 있는 날에는 흔적이 없다", () => {
    expect(visitingFriend({ entries: [entry("2026-11-26", 4, { isSample: true })], segments: segs(3), character: "fumi" }, "2026-11-26")).toBeNull();
  });

  it("AC-2 오늘 기록 뒤에 마디가 더 생겨도 그날 친구는 바뀌지 않는다", () => {
    const today = [entry("2026-11-26", 4)];
    const before = visitingFriend({ entries: today, segments: [...segs(2), segment("2026-11-26")], character: "fumi" }, "2026-11-26");
    const after = visitingFriend({ entries: today, segments: [...segs(2), segment("2026-11-26"), segment("2026-11-26", { source: "focus_timer" })], character: "fumi" }, "2026-11-26");
    expect(after).toBe(before);
  });

  it("AC-2 쪽지를 끈 사람에게는 포테가 오지 않아(소인은 쪽지에 찍힌다) 늘 흔적이 보인다", () => {
    const today = [entry("2026-11-26", 4)];
    const picks = [2, 3, 4, 5].map((n) => visitingFriend({ entries: today, segments: segs(n), character: "fumi", notesOn: false }, "2026-11-26"));
    expect(picks).toEqual(["yuzu", "soba", "yuzu", "soba"]);
  });
});

describe("AC-2 한 줄 본문은 동작을 가르지 않는다", () => {
  it("AC-2 같은 기분이면 본문이 달라도 쪽지, 친구 흔적, 칸 상태가 같다", () => {
    const plain = [entry("2026-11-26", 1, { note: "붕어빵 샀다" })];
    const heavy = [entry("2026-11-26", 1, { note: "자해" })];
    const data = (entries: typeof plain) => ({ entries, segments: segs(3), character: "fumi" as const });
    expect(visitingFriend(data(heavy), "2026-11-26")).toBe(visitingFriend(data(plain), "2026-11-26"));
    expect(noteFor(heavy, "2026-11-26")).toBe(noteFor(plain, "2026-11-26"));
    const cells = (entries: typeof plain) => dayCells(["2026-11-26"], { ...data(entries), timers: [] }, "2026-11-26");
    expect(cells(heavy)).toEqual(cells(plain));
  });
});
