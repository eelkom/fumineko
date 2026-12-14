import { describe, expect, it } from "vitest";
import { behaviorOpen, createEntry, emptyYard, fumiPose, YARD_BEHAVIOR_LEVEL, yardSpeech, yardStatus, type Entry, type LocalDate, type YardScene, type YardState } from "../src";

const FIRST: LocalDate = "2026-12-01";
const at = (h: number) => new Date(2026, 11, 10, h);
const sentAt = (h: number): Entry => createEntry({ now: () => at(h), uuid: () => "71000000-0000-4000-8000-000000000001" }, { mood: 4 });
/** 화면에 보이는 단계(1부터)로 마당 상태를 만든다 */
const atLevel = (shown: number): YardState => ({ ...emptyYard(), level: shown - 1, cells: (shown - 1) * 5, lastOpenedOn: "2026-12-10" });
const scene = (now: Date, state: YardState, entries: Entry[] = []): YardScene => ({ state, now, firstMet: FIRST, entries });

describe("AC-2 단계 행동", () => {
  it("AC-2 2단계에 고개 움직이기, 3단계에 뒹굴기, 4단계에 애칭, 5단계에 아침 마중이 열린다", () => {
    expect(YARD_BEHAVIOR_LEVEL).toEqual({ headTurn: 2, roll: 3, nickname: 4, greet: 5 });
    expect([1, 2].map((l) => behaviorOpen(atLevel(l), "headTurn"))).toEqual([false, true]);
    expect([4, 5].map((l) => behaviorOpen(atLevel(l), "greet"))).toEqual([false, true]);
  });

  it("AC-2 열린 행동은 흐려진 칸이 있어도 사라지지 않는다", () => {
    expect(behaviorOpen({ ...atLevel(5), faded: 2, cells: 4 * 5 }, "greet")).toBe(true);
  });

  it("AC-2 뒹굴기가 열리기 전에는 봉투를 보낸 아침에 편히 쉬고, 열리면 뒹군다", () => {
    expect(fumiPose(scene(at(8), atLevel(2), [sentAt(7)]))).toBe("rest");
    expect(fumiPose(scene(at(8), atLevel(3), [sentAt(7)]))).toBe("roll");
  });

  it("AC-2 마중이 열리면 봉투를 보내기 전 아침에 마당 문 앞에서 기다리고 그날 처음 열면 기다렸다고 말한다", () => {
    expect(fumiPose(scene(at(8), atLevel(5)))).toBe("greet");
    expect(yardSpeech(scene(at(8), atLevel(5)), true)).toEqual({ key: "greet" });
    // 다시 열거나, 봉투를 보냈거나, 아침이 아니면 마중하지 않는다
    expect(yardSpeech(scene(at(8), atLevel(5)), false).key).toBe("time");
    expect(fumiPose(scene(at(8), atLevel(5), [sentAt(7)]))).toBe("roll");
    expect(fumiPose(scene(at(13), atLevel(5)))).toBe("doze");
    expect(fumiPose(scene(at(8), atLevel(4)))).toBe("stretch");
  });

  it("AC-2 마중하는 동안 지금 후미는 마당 문 앞에서 기다리는 중이다", () => {
    expect(yardStatus(scene(at(8), atLevel(5))).doing).toEqual({ key: "greeting" });
    expect(yardStatus(scene(at(8), atLevel(4))).doing).toEqual({ key: "time", part: "morning" });
  });

  it("AC-6 친구가 온 아침은 친구가 먼저라 마중하지 않는다", () => {
    // 만난 지 30일째(12월 30일)는 포테가 처음 오는 날이다
    const friendDay = new Date(2026, 11, 30, 8);
    expect(fumiPose(scene(friendDay, { ...atLevel(5), lastOpenedOn: "2026-12-30" }))).toBe("stretch");
    expect(yardSpeech(scene(friendDay, { ...atLevel(5), lastOpenedOn: "2026-12-30" }), true)).toEqual({ key: "friend", friend: "pote" });
  });
});
