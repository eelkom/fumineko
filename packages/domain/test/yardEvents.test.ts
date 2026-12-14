import { describe, expect, it } from "vitest";
import { actInYard, emptyYard, greetYard, openYard, visitYard, type LocalDate } from "../src";

const FIRST: LocalDate = "2026-12-01";
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(y, m - 1, d, h, min);

describe("AC-2 AC-5 AC-6 마당에서 일어난 일을 적기", () => {
  it("AC-4 그날 처음 열 때만 처음 연 말을 건넬 차례이고, 다음 날 다시 차례가 온다", () => {
    const first = greetYard(emptyYard(), "2026-12-09");
    expect(first).toEqual({ state: { ...emptyYard(), speechOn: "2026-12-09" }, first: true });
    expect(greetYard(first.state, "2026-12-09").first).toBe(false);
    expect(greetYard(first.state, "2026-12-10").first).toBe(true);
  });

  it("AC-6 친구가 오는 날 친구가 있는 시각에 처음 열면 만난 친구에 더하고 그 시각을 적는다. 다시 와도 한 번이다", () => {
    const noon = at(2026, 12, 7, 12, 40);
    const state = visitYard(visitYard(openYard({ ...emptyYard(), lastOpenedOn: "2026-12-06" }, "2026-12-07"), noon, FIRST), at(2026, 12, 7, 15), FIRST);
    expect(state.friendsMet).toEqual(["soba"]);
    expect(state.log).toEqual([{ at: noon.toISOString(), kind: "friend", friend: "soba" }]);
  });

  it("AC-6 친구가 집에 간 시각에 처음 열어도 친구는 왔다 갔으므로 만난 친구에 더하되 시각은 적지 않는다", () => {
    const state = visitYard(openYard({ ...emptyYard(), lastOpenedOn: "2026-12-06" }, "2026-12-07"), at(2026, 12, 7, 22), FIRST);
    expect(state.friendsMet).toEqual(["soba"]);
    expect(state.log).toBeUndefined();
  });

  it("AC-6 비운 사이 지난 친구 날도 만난 친구에 더한다", () => {
    const state = visitYard(openYard({ ...emptyYard(), lastOpenedOn: "2026-12-05" }, "2026-12-30"), at(2026, 12, 30, 12), FIRST);
    expect(state.friendsMet).toEqual(["soba", "pote"]);
    expect(state.log).toEqual([{ at: at(2026, 12, 30, 12).toISOString(), kind: "friend", friend: "pote" }]);
    expect(visitYard({ ...emptyYard(), lastOpenedOn: "2026-12-06" }, at(2026, 12, 6, 12), FIRST).friendsMet).toBeUndefined();
  });

  it("AC-2 AC-5 쓰다듬기, 낙엽 쓸기, 불 끄기를 시각과 함께 적고, 돌아와 처음 쓰다듬은 것은 마음이 돌아왔다고 적는다", () => {
    const back = openYard({ ...emptyYard(), lastOpenedOn: "2026-12-05", cells: 2 }, "2026-12-09");
    const t1 = at(2026, 12, 9, 13, 30);
    const t2 = at(2026, 12, 9, 13, 31);
    const t3 = at(2026, 12, 9, 22, 40);
    let s = actInYard(back, "pet", t1);
    s = actInYard(s, "pet", t1);
    s = actInYard(s, "sweep", t2);
    s = actInYard(s, "sweep", t2);
    s = actInYard(s, "lightsOff", at(2026, 12, 9, 15));
    s = actInYard(s, "lightsOff", t3);
    expect(s.log).toEqual([
      { at: t1.toISOString(), kind: "welcome" },
      { at: t2.toISOString(), kind: "sweep" },
      { at: t3.toISOString(), kind: "lightsOff" },
    ]);
    expect(s.leaves).toBe(0);
  });

  it("AC-2 그날 처음 쓰다듬은 것만 적는다", () => {
    const t = at(2026, 12, 9, 10);
    const s = actInYard(actInYard({ ...emptyYard(), lastOpenedOn: "2026-12-09" }, "pet", t), "pet", at(2026, 12, 9, 11));
    expect(s.log).toEqual([{ at: t.toISOString(), kind: "pet" }]);
  });

  it("AC-5 다음 날 처음 열면 어제 기록을 비운다", () => {
    const s = actInYard({ ...emptyYard(), lastOpenedOn: "2026-12-09" }, "pet", at(2026, 12, 9, 10));
    expect(openYard(s, "2026-12-10").log).toBeUndefined();
    expect(openYard(s, "2026-12-09").log).toHaveLength(1);
  });

  it("AC-2 AC-5 자정을 넘겨 화면을 연 채 불을 끄면 새 날 기록으로 적고, 그날 처음 열 때 지우지 않는다", () => {
    const evening = actInYard({ ...emptyYard(), lastOpenedOn: "2026-12-09" }, "pet", at(2026, 12, 9, 20));
    const after = at(2026, 12, 10, 0, 30);
    const off = actInYard(evening, "lightsOff", after);
    expect(off.lightsOffOn).toBe("2026-12-09");
    const opened = openYard(off, "2026-12-10");
    expect(opened.log).toEqual([{ at: after.toISOString(), kind: "lightsOff" }]);
  });

  it("AC-2 어제 쓰다듬었어도 오늘 처음 쓰다듬으면 적고, 낙엽이 없을 때 쓸기는 적지 않는다", () => {
    const yesterday = actInYard({ ...emptyYard(), lastOpenedOn: "2026-12-08" }, "pet", at(2026, 12, 8, 10));
    const today = openYard(yesterday, "2026-12-09");
    const t = at(2026, 12, 9, 10);
    expect(actInYard(today, "pet", t).log).toEqual([{ at: t.toISOString(), kind: "pet" }]);
    expect(actInYard(today, "sweep", t).log).toBeUndefined();
  });

  it("AC-1 처음 온 시각은 한 번만 적고, 첫날이 아니면 적지 않는다", () => {
    const t1 = at(2026, 12, 1, 9);
    const once = visitYard(visitYard(openYard(undefined, "2026-12-01"), t1, FIRST), at(2026, 12, 1, 10), FIRST);
    expect(once.log).toEqual([{ at: t1.toISOString(), kind: "arrived" }]);
    expect(visitYard({ ...emptyYard(), lastOpenedOn: "2026-12-02" }, at(2026, 12, 2, 9), FIRST).log).toBeUndefined();
  });
});
