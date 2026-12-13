import { describe, expect, it } from "vitest";
import { actInYard, createEntry, emptyYard, fumiPose, type Entry, type LocalDate, type YardScene, type YardState } from "../src";

const FIRST: LocalDate = "2026-12-01";
let n = 0;
const at = (h: number, min = 0) => new Date(2026, 11, 10, h, min);
const entryAt = (when: Date, extra: Partial<Entry> = {}): Entry => ({
  ...createEntry({ now: () => when, uuid: () => `70000000-0000-4000-8000-${String(++n).padStart(12, "0")}` }, { mood: 4 }),
  ...extra,
});
const open = (): YardState => ({ ...emptyYard(), lastOpenedOn: "2026-12-10" });
const scene = (now: Date, entries: Entry[] = [], state: YardState = open()): YardScene => ({ state, now, firstMet: FIRST, entries });

describe("AC-1 후미 시간대 자세", () => {
  it("AC-1 봉투를 보내기 전에는 아침 기지개, 낮 우체통 옆 꾸벅, 저녁 노을 보기, 밤 졸린 눈이다", () => {
    expect([at(6), at(10, 59), at(11), at(16, 59), at(17), at(20, 59), at(21), at(5, 59)].map((now) => fumiPose(scene(now)))).toEqual([
      "stretch",
      "stretch",
      "doze",
      "doze",
      "sunset",
      "sunset",
      "drowsy",
      "drowsy",
    ]);
  });

  it("AC-1 오늘 봉투를 보낸 뒤에는 아침 뒹굴기, 낮 볕에서 낮잠, 저녁 편히 쉬기, 밤 졸린 눈이다", () => {
    const sent = [entryAt(at(7))];
    // 뒹굴기는 3단계에 열린다
    const rolling = { ...open(), level: 2, cells: 10 };
    expect([at(8), at(13), at(18), at(22)].map((now) => fumiPose(scene(now, sent, rolling)))).toEqual(["roll", "nap", "rest", "drowsy"]);
  });

  it("AC-1 어제 보낸 봉투, 지운 봉투, 예시 봉투는 오늘 보낸 것으로 세지 않는다", () => {
    const yesterday = entryAt(new Date(2026, 11, 9, 20));
    const deleted = entryAt(at(7), { deletedAt: at(7, 30).toISOString() });
    const sample = entryAt(at(7), { isSample: true });
    expect(fumiPose(scene(at(8), [yesterday, deleted, sample]))).toBe("stretch");
  });

  it("AC-1 불을 끈 밤은 잠들고, 서운한 동안은 시간대와 상관없이 시무룩하다", () => {
    const off = actInYard(open(), "lightsOff", at(22));
    expect(fumiPose(scene(at(22), [], off))).toBe("sleep");
    expect(fumiPose(scene(at(9), [entryAt(at(8))], { ...open(), sulky: true }))).toBe("sulky");
  });
});
