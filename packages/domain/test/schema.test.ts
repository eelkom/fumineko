import { describe, expect, it } from "vitest";
import { entrySchema, segmentSchema, timerSessionSchema } from "../src";
import { entry, segment } from "./fixtures";

const timer = {
  id: "20000000-0000-4000-8000-000000000001",
  createdAt: "2026-11-24T09:00:00.000Z",
  updatedAt: "2026-11-24T09:25:00.000Z",
  plannedSec: 1500,
  startedAt: "2026-11-24T09:00:00.000Z",
  endedAt: "2026-11-24T09:25:00.000Z",
  endedLocalDate: "2026-11-24",
  status: "completed",
};

const rejects = (schema: { safeParse(v: unknown): { success: boolean } }, value: unknown) =>
  expect(schema.safeParse(value).success).toBe(false);

describe("AC-3 기록 스키마는 받는 값과 거르는 값이 정해져 있다", () => {
  it("AC-3 올바른 기록·마디·타이머는 그대로 받는다", () => {
    const e = entry("2026-11-24", 5, { note: "가".repeat(80), isSample: true });
    expect(entrySchema.parse(e)).toEqual(e);
    const s = segment("2026-11-24", { refId: e.id });
    expect(segmentSchema.parse(s)).toEqual(s);
    expect(timerSessionSchema.parse(timer)).toEqual(timer);
  });

  it("AC-3 형식이 틀린 id·시각·날짜를 거른다", () => {
    rejects(entrySchema, { ...entry("2026-11-24"), id: "ent_1" });
    rejects(entrySchema, { ...entry("2026-11-24"), updatedAt: "2026-11-24 09:00" });
    rejects(entrySchema, { ...entry("2026-11-24"), deletedAt: "어제" });
    rejects(entrySchema, entry("2026-13-01"));
    rejects(segmentSchema, segment("2026-11-24", { refId: "entry-1" }));
    rejects(timerSessionSchema, { ...timer, endedLocalDate: "24/11/2026" });
  });

  it("AC-3 범위 밖 값과 정해지지 않은 값을 거른다", () => {
    rejects(entrySchema, { ...entry("2026-11-24"), mood: 6 });
    rejects(entrySchema, entry("2026-11-24", 3, { note: "가".repeat(81) }));
    rejects(entrySchema, { ...entry("2026-11-24"), isSample: "yes" });
    rejects(segmentSchema, { ...segment("2026-11-24"), patternId: "unknown" });
    rejects(segmentSchema, { ...segment("2026-11-24"), rarity: "legendary" });
    rejects(segmentSchema, { ...segment("2026-11-24"), source: "purchase" });
    rejects(timerSessionSchema, { ...timer, plannedSec: 0 });
    rejects(timerSessionSchema, { ...timer, plannedSec: 90.5 });
    rejects(timerSessionSchema, { ...timer, status: "paused" });
  });

  it("AC-3 빠진 필수 값을 거른다", () => {
    const { localDate: _, ...noDate } = entry("2026-11-24");
    rejects(entrySchema, noDate);
    const { startedAt: __, ...noStart } = timer;
    rejects(timerSessionSchema, noStart);
  });
});
