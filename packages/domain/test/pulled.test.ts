import { describe, expect, it } from "vitest";
import { pulledWinners, softDelete, touch } from "../src";
import { entry } from "./fixtures";

const at = (iso: string) => new Date(iso);

describe("받은 레코드 합치기", () => {
  it("AC-5 받은 쪽이 늦게 고쳤으면 받은 쪽을 쓰고, 기기 쪽이 늦으면 쓰지 않는다", () => {
    const local = entry("2026-11-24");
    const newer = touch(local, { mood: 5 }, at("2026-11-26T00:00:00.000Z"));
    expect(pulledWinners([local], [newer])).toEqual([newer]);
    const older = touch(local, { mood: 1 }, at("2025-12-31T00:00:00.000Z"));
    expect(pulledWinners([local], [older])).toEqual([]);
  });

  it("AC-5 고친 시각이 같으면 지운 쪽이 이기고 되살아나지 않는다", () => {
    const local = entry("2026-11-24");
    const gone = softDelete(local, at("2026-11-26T00:00:00.000Z"));
    const sameTimeAlive = touch(local, { mood: 2 }, at("2026-11-26T00:00:00.000Z"));
    expect(pulledWinners([sameTimeAlive], [gone])).toEqual([gone]);
    expect(pulledWinners([gone], [sameTimeAlive])).toEqual([]);
  });

  it("AC-5 시각도 지운 상태도 같으면 서버에서 받은 쪽을 따른다(서버는 직렬화 비교를 하지 않는다)", () => {
    const base = entry("2026-11-24");
    const a = touch(base, { note: "a" }, at("2026-11-26T00:00:00.000Z"));
    const z = touch(base, { note: "z" }, at("2026-11-26T00:00:00.000Z"));
    expect(pulledWinners([z], [a])).toEqual([a]);
    expect(pulledWinners([a], [z])).toEqual([z]);
  });

  it("기기에 없는 레코드는 쓰고, 기기와 똑같은 레코드는 다시 쓰지 않는다", () => {
    const mine = entry("2026-11-24");
    const theirs = entry("2026-11-25", 4, { id: "00000000-0000-4000-8000-0000000000f2" });
    expect(pulledWinners([mine], [theirs, { ...mine }])).toEqual([theirs]);
  });

  it("받은 묶음에 같은 레코드가 여럿이면 그 안에서 이기는 하나만 쓴다", () => {
    const base = entry("2026-11-24");
    const late = touch(base, { mood: 5 }, at("2026-11-27T00:00:00.000Z"));
    const early = touch(base, { mood: 1 }, at("2026-11-26T00:00:00.000Z"));
    expect(pulledWinners([], [late, early])).toEqual([late]);
  });
});
