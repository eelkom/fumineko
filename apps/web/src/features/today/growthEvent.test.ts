import { createGiftSegments, createSegment, type DomainDeps } from "@fumineko/domain";
import { describe, expect, it } from "vitest";
import { growthEvent } from "./growthEvent";

let n = 0;
const at = (d: Date, random = 0.9): DomainDeps => ({ now: () => d, random: () => random, uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}` });

describe("기록한 순간의 반응", () => {
  const gifts = createGiftSegments(at(new Date(2026, 10, 20, 9)));

  it("새 마디가 없으면 반응하지 않는다", () => {
    expect(growthEvent(gifts, [...gifts], 1)).toBeNull();
  });

  it("한 마디가 늘면 5cm 자랐고, 10cm에서 15cm로 소시지를 넘는다", () => {
    const seg = createSegment(at(new Date(2026, 10, 24, 21)), { source: "daily_entry", mood: 4 });
    expect(growthEvent(gifts, [...gifts, seg], 1)).toMatchObject({ seq: 1, segment: { id: seg.id }, grewCm: 5, lengthCm: 15, crossed: [{ id: "sausage" }] });
  });

  it("목표를 넘지 않으면 축하하지 않고, 레어 무늬는 그대로 알 수 있다", () => {
    const first = createSegment(at(new Date(2026, 10, 24, 21)), { source: "daily_entry", mood: 4 });
    const rare = createSegment(at(new Date(2026, 10, 25, 21), 0.1), { source: "daily_entry", mood: 5 });
    const ev = growthEvent([...gifts, first], [...gifts, first, rare], 2);
    expect(ev?.crossed).toEqual([]);
    expect(ev?.segment).toMatchObject({ rarity: "rare", patternId: "hearts" });
  });

  it("다른 탭에서 여러 마디가 한꺼번에 오면 가장 최근 마디로 한 번 반응한다", () => {
    const a = createSegment(at(new Date(2026, 10, 24, 21)), { source: "daily_entry", mood: 3 });
    const b = createSegment(at(new Date(2026, 10, 25, 21)), { source: "daily_entry", mood: 3 });
    expect(growthEvent(gifts, [...gifts, b, a], 3)).toMatchObject({ segment: { id: b.id }, grewCm: 10 });
  });
});
