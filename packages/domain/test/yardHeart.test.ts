import { describe, expect, it } from "vitest";
import { emptyYard, heartView, lightsAreOff, openYard, readLetters, recordEnvelope, yardAction, type YardState } from "../src";
import { entry } from "./fixtures";

const D = "2026-12-10";
const yard = (patch: Partial<YardState> = {}): YardState => ({ ...emptyYard(), ...patch });

describe("AC-2 후미 마음 점수", () => {
  it("AC-2 봉투 2점과 그날 처음 쓰다듬기 1점이 모여 3점이면 한 칸이 찬다", () => {
    const afterEnvelope = yardAction(yard(), "envelope", D);
    expect(heartView(afterEnvelope)).toMatchObject({ level: 0, filled: 0 });
    const afterPet = yardAction(afterEnvelope, "pet", D);
    expect(heartView(afterPet)).toEqual({ level: 0, filled: 1, faded: 0, empty: 4 });
  });

  it("AC-2 불 끄기와 낙엽 쓸기는 1점이다. 봉투 없이도 세 가지로 한 칸이 찬다", () => {
    let s = yard({ leaves: 2 });
    s = yardAction(s, "pet", D);
    s = yardAction(s, "lightsOff", D, 22);
    expect(heartView(s).filled).toBe(0);
    s = yardAction(s, "sweep", D);
    expect(heartView(s).filled).toBe(1);
  });

  it("AC-2 같은 일은 하루에 한 번만 센다(두 번째 쓰다듬기는 점수가 없다)", () => {
    let s = yardAction(yard(), "pet", D);
    s = yardAction(s, "pet", D);
    s = yardAction(s, "pet", D);
    s = yardAction(s, "lightsOff", D, 22);
    expect(heartView(s).filled).toBe(0);
  });

  it("AC-2 하루에 찰 수 있는 것은 한 칸이다. 넘친 점수와 3점이 안 된 점수는 다음 날로 넘어가지 않는다", () => {
    let s = yard({ leaves: 1 });
    for (const a of ["envelope", "pet", "lightsOff", "sweep"] as const) s = yardAction(s, a, D);
    expect(heartView(s).filled).toBe(1);
    s = yardAction(s, "envelope", "2026-12-11");
    expect(heartView(s).filled).toBe(1);
    s = yardAction(s, "pet", "2026-12-12");
    expect(heartView(s).filled).toBe(1);
  });

  it("AC-2 다섯 칸이 차면 단계가 오르고 새 단계의 칸은 비어서 시작한다", () => {
    let s = yard();
    for (let i = 0; i < 5; i++) {
      const day = `2026-12-${String(10 + i).padStart(2, "0")}`;
      s = yardAction(yardAction(s, "envelope", day), "pet", day);
    }
    expect(heartView(s)).toEqual({ level: 1, filled: 0, faded: 0, empty: 5 });
  });

  it("AC-2 낙엽이 없으면 쓸기는 점수가 없고, 쓸면 낙엽이 모두 치워진다", () => {
    expect(heartView(yardAction(yardAction(yard(), "envelope", D), "sweep", D)).filled).toBe(0);
    expect(yardAction(yard({ leaves: 4 }), "sweep", D).leaves).toBe(0);
  });
});

describe("AC-2 AC-8 예시 데이터는 마음에 들어가지 않는다", () => {
  it("AC-8 예시 기록으로는 봉투 점수가 오르지 않는다. 진짜 오늘 기록이면 오른다", () => {
    const pet = yardAction(yard(), "pet", D);
    expect(recordEnvelope(pet, entry(D, 3, { isSample: true }), D)).toEqual(pet);
    expect(heartView(recordEnvelope(pet, entry(D, 3), D)).filled).toBe(1);
  });

  it("AC-2 지운 기록이나 다른 날 기록으로는 오늘 봉투 점수가 오르지 않는다", () => {
    const pet = yardAction(yard(), "pet", D);
    expect(heartView(recordEnvelope(pet, entry("2026-12-09"), D)).filled).toBe(0);
    expect(heartView(recordEnvelope(pet, entry(D, 3, { deletedAt: "2026-12-10T10:00:00.000Z" }), D)).filled).toBe(0);
  });
});

describe("AC-3 비운 날과 흐려진 칸", () => {
  const filled3 = yard({ lastOpenedOn: "2026-12-01", cells: 3 });

  it("AC-3 이틀 비운 것으로는 흐려지지 않고, 사흘 이상이면 한 칸, 이레 이상이면 두 칸이 흐려진다", () => {
    expect(heartView(openYard(filled3, "2026-12-04")).faded).toBe(0); // 2, 3일 비움
    expect(heartView(openYard(filled3, "2026-12-05")).faded).toBe(1); // 사흘
    expect(heartView(openYard(filled3, "2026-12-08")).faded).toBe(1); // 엿새
    expect(heartView(openYard(filled3, "2026-12-09")).faded).toBe(2); // 이레
    expect(heartView(openYard(filled3, "2027-03-01")).faded).toBe(2);
  });

  it("AC-3 흐려진 칸은 모두 합쳐 두 칸을 넘지 않는다(다시 오래 비워도 더 줄지 않는다)", () => {
    const once = openYard(yard({ lastOpenedOn: "2026-12-01", cells: 4 }), "2026-12-09");
    const twice = openYard(once, "2026-12-20");
    expect(heartView(twice)).toMatchObject({ filled: 2, faded: 2 });
  });

  it("AC-3 단계는 내려가지 않는다. 지금 단계에 찬 칸이 없으면 흐려질 칸도 없다", () => {
    const leveled = yard({ lastOpenedOn: "2026-12-01", cells: 5, level: 1 });
    expect(heartView(openYard(leveled, "2026-12-20"))).toEqual({ level: 1, filled: 0, faded: 0, empty: 5 });
    const one = yard({ lastOpenedOn: "2026-12-01", cells: 6, level: 1 });
    expect(heartView(openYard(one, "2026-12-20"))).toEqual({ level: 1, filled: 0, faded: 1, empty: 4 });
  });

  it("AC-3 오늘은 쉬기로 쉰 날은 앱을 연 날이라 비운 날로 세지 않는다", () => {
    // 12-01에 열고, 12-02~12-04는 날마다 열어 쉬기를 눌렀고, 12-07에 돌아왔다: 비운 날은 12-05, 12-06 이틀
    let s = filled3;
    for (const day of ["2026-12-02", "2026-12-03", "2026-12-04"]) s = openYard(s, day);
    s = openYard(s, "2026-12-07");
    expect(heartView(s).faded).toBe(0);
  });

  it("AC-3 같은 날 다시 열거나 다음 날 열면 아무것도 흐려지지 않고, 기기 시계가 뒤로 가도 마지막으로 연 날은 줄지 않는다", () => {
    expect(openYard(filled3, "2026-12-01")).toEqual(filled3);
    expect(heartView(openYard(filled3, "2026-12-02")).faded).toBe(0);
    expect(openYard(filled3, "2026-11-20").lastOpenedOn).toBe("2026-12-01");
  });

  it("AC-3 처음 열면 마지막으로 연 날만 남고 흐려지지 않는다", () => {
    const first = openYard(undefined, D);
    expect(first.lastOpenedOn).toBe(D);
    expect(heartView(first)).toEqual({ level: 0, filled: 0, faded: 0, empty: 5 });
    expect(first.sulky).toBeUndefined();
  });
});

describe("AC-4 돌아와 처음 쓰다듬기와 시무룩", () => {
  it("AC-4 이틀 이상 비우고 돌아오면 시무룩하고, 하루만 비웠으면 아니다", () => {
    const base = yard({ lastOpenedOn: "2026-12-01" });
    expect(openYard(base, "2026-12-03").sulky).toBeUndefined(); // 하루 비움
    expect(openYard(base, "2026-12-04").sulky).toBe(true); // 이틀 비움
  });

  it("AC-4 돌아와 처음 쓰다듬으면 흐려진 칸 하나가 하루 한도와 별개로 바로 물들고 시무룩이 풀린다", () => {
    let s = openYard(yard({ lastOpenedOn: "2026-12-01", cells: 3 }), "2026-12-09");
    expect(heartView(s)).toMatchObject({ filled: 1, faded: 2 });
    s = yardAction(s, "envelope", "2026-12-09");
    s = yardAction(s, "pet", "2026-12-09");
    // 되돌림 한 칸 + 그날 3점으로 찬 한 칸(흐려진 칸을 먼저 물들인다)
    expect(heartView(s)).toMatchObject({ filled: 3, faded: 0 });
    expect(s.sulky).toBeUndefined();
  });

  it("AC-4 쓰다듬기가 아닌 일로는 흐려진 칸이 되돌아오지 않고 시무룩도 그대로다", () => {
    let s = openYard(yard({ lastOpenedOn: "2026-12-01", cells: 3, leaves: 1 }), "2026-12-09");
    s = yardAction(s, "sweep", "2026-12-09");
    s = yardAction(s, "lightsOff", "2026-12-09", 22);
    expect(heartView(s)).toMatchObject({ filled: 1, faded: 2 });
    expect(s.sulky).toBe(true);
  });

  it("AC-4 쓰다듬지 않고 다음 날 다시 열어도 시무룩은 처음 쓰다듬을 때까지 이어진다", () => {
    let s = openYard(yard({ lastOpenedOn: "2026-12-01", cells: 3 }), "2026-12-09");
    s = openYard(s, "2026-12-10");
    expect(s.sulky).toBe(true);
    s = yardAction(s, "pet", "2026-12-10");
    expect(s.sulky).toBeUndefined();
    expect(heartView(s)).toMatchObject({ filled: 2, faded: 1 });
  });

  it("AC-4 되돌림은 돌아온 뒤 처음 쓰다듬을 때 한 번뿐이다", () => {
    let s = openYard(yard({ lastOpenedOn: "2026-12-01", cells: 3 }), "2026-12-09");
    s = yardAction(s, "pet", "2026-12-09");
    s = yardAction(s, "pet", "2026-12-10");
    expect(heartView(s)).toMatchObject({ filled: 2, faded: 1 });
  });

  it("AC-4 흐려진 칸이 없이 돌아와도 시무룩은 처음 쓰다듬으면 풀린다", () => {
    let s = openYard(yard({ lastOpenedOn: "2026-12-01" }), "2026-12-04");
    s = yardAction(s, "pet", "2026-12-04");
    expect(s.sulky).toBeUndefined();
    expect(heartView(s)).toMatchObject({ filled: 0, faded: 0 });
  });
});

describe("AC-5 비운 흔적", () => {
  it("AC-5 비운 날마다 낙엽 하나와 편지 한 통이 쌓이고 낙엽은 다섯, 편지는 세 통까지다", () => {
    const base = yard({ lastOpenedOn: "2026-12-01" });
    expect(openYard(base, "2026-12-02")).toMatchObject({ leaves: 0, unreadLetters: 0 });
    expect(openYard(base, "2026-12-04")).toMatchObject({ leaves: 2, unreadLetters: 2 });
    expect(openYard(base, "2026-12-20")).toMatchObject({ leaves: 5, unreadLetters: 3 });
  });

  it("AC-5 남은 흔적에 더해 쌓이고 한도를 넘지 않는다", () => {
    const s = openYard(yard({ lastOpenedOn: "2026-12-01", leaves: 4, unreadLetters: 2 }), "2026-12-04");
    expect(s).toMatchObject({ leaves: 5, unreadLetters: 3 });
  });

  it("AC-5 우체통에서 읽으면 안 읽은 편지가 없어진다", () => {
    expect(readLetters(yard({ unreadLetters: 3 })).unreadLetters).toBe(0);
  });
});

describe("다른 판의 앱이 쓴 값", () => {
  it("한도를 넘는 칸 수를 받아도 마음 줄은 다섯 칸 안으로 그린다", () => {
    expect(heartView(yard({ cells: 3, faded: 4 }))).toEqual({ level: 0, filled: 3, faded: 2, empty: 0 });
    expect(heartView(yard({ cells: 9, level: 1, faded: 2 }))).toEqual({ level: 1, filled: 4, faded: 1, empty: 0 });
  });
});

describe("불 끄기", () => {
  it("불은 밤에만 끈다. 밤이 아니면 점수도 꺼진 밤도 남지 않는다", () => {
    const day = yardAction(yard(), "lightsOff", D, 12);
    expect(day).toEqual(yard());
    expect(yardAction(yard(), "lightsOff", D).lightsOffOn).toBeUndefined();
    expect(yardAction(yard(), "lightsOff", D, 22).lightsOffOn).toBe(D);
    expect(yardAction(yard(), "pet", D).lightsOffOn).toBeUndefined();
  });

  it("밤에만이라는 제한은 불 끄기에만 있다. 낮 시각을 넘겨도 다른 일은 센다", () => {
    expect(yardAction(yard(), "pet", D, 12).dayDone).toEqual(["pet"]);
    expect(yardAction(yard(), "pet", D, 23).lightsOffOn).toBeUndefined();
  });

  it("밤에 끈 불은 그 전 낮에는 꺼져 있지 않다", () => {
    const off = yardAction(yard(), "lightsOff", D, 23);
    expect(lightsAreOff(off, D, 12)).toBe(false);
    expect(lightsAreOff(off, D, 20)).toBe(false);
  });

  it("밤에 끈 불은 그 밤 동안 꺼져 있고 아침이 되면 저절로 켜진다", () => {
    const off = yardAction(yard(), "lightsOff", D, 23);
    expect(lightsAreOff(off, D, 23)).toBe(true);
    expect(lightsAreOff(off, "2026-12-11", 2)).toBe(true);
    expect(lightsAreOff(off, "2026-12-11", 6)).toBe(false);
    expect(lightsAreOff(off, "2026-12-11", 23)).toBe(false);
  });

  it("자정 넘어 끈 불은 전날 밤의 불이다", () => {
    const off = yardAction(yard(), "lightsOff", "2026-12-11", 1);
    expect(lightsAreOff(off, "2026-12-11", 3)).toBe(true);
    expect(lightsAreOff(off, "2026-12-11", 21)).toBe(false);
  });
});
