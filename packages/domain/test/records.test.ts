import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { activeEntriesById, countedEntries, entrySchema, mergeRecords, newMeta, recordMetaSchema, softDelete, touch } from "../src";
import { entry, fixedDeps } from "./fixtures";

describe("AC-2 레코드 메타", () => {
  it("AC-2 만들면 UUID·createdAt·updatedAt을 같은 시각으로 채운다", () => {
    const { deps } = fixedDeps(new Date("2026-11-24T12:00:00.000Z"));
    const meta = newMeta(deps);
    expect(recordMetaSchema.parse(meta)).toEqual(meta);
    expect(meta).toMatchObject({ createdAt: "2026-11-24T12:00:00.000Z", updatedAt: "2026-11-24T12:00:00.000Z" });
    expect(meta).not.toHaveProperty("deletedAt");
  });

  it("AC-2 고치면 updatedAt만 바뀌고, 지우면 deletedAt을 남긴다", () => {
    const e = entry("2026-11-24");
    const later = new Date("2026-11-25T00:00:00.000Z");
    const edited = touch(e, { mood: 5 }, later);
    expect(entrySchema.parse(edited)).toMatchObject({ id: e.id, createdAt: e.createdAt, updatedAt: later.toISOString(), mood: 5 });
    expect(softDelete(e, later)).toMatchObject({ id: e.id, deletedAt: later.toISOString(), updatedAt: later.toISOString() });
  });

  it("AC-2 스키마는 UUID가 아닌 id와 80자 넘는 한 줄을 거부한다", () => {
    expect(entrySchema.safeParse({ ...entry("2026-11-24"), id: "ent_1" }).success).toBe(false);
    expect(entrySchema.safeParse(entry("2026-11-24", 3, { note: "가".repeat(81) })).success).toBe(false);
    expect(entrySchema.safeParse({ ...entry("2026-11-24"), localDate: "2026-02-30" }).success).toBe(false);
  });

  it("AC-2 합치기는 updatedAt이 늦은 쪽, 같으면 지운 쪽이 이기고 순서와 무관하다", () => {
    const e = entry("2026-11-24");
    const newer = touch(e, { mood: 1 }, new Date("2026-11-26T00:00:00.000Z"));
    const deleted = softDelete(e, new Date("2026-11-25T00:00:00.000Z"));
    expect(mergeRecords([newer], [deleted])).toEqual([newer]);
    const tie = { ...deleted, updatedAt: newer.updatedAt };
    expect(mergeRecords([newer], [tie])).toEqual([tie]);
    expect(softDelete(deleted, new Date("2026-12-01T00:00:00.000Z"))).toBe(deleted);
    const loose = { ...newer, updatedAt: "2026-11-26T00:00:00Z", mood: 2 as const };
    const finer = { ...newer, updatedAt: "2026-11-26T00:00:00.500Z" };
    expect(mergeRecords([finer], [loose])).toEqual([finer]);

    const version = fc.record({ mood: fc.constantFrom(1, 2, 3, 4, 5), at: fc.integer({ min: 0, max: 3 }) });
    fc.assert(
      fc.property(fc.array(version), fc.array(version), (xs, ys) => {
        const recs = (vs: typeof xs) => vs.map((v) => touch(e, { mood: v.mood as 1 }, new Date(1.7e12 + v.at)));
        const ab = mergeRecords(recs(xs), recs(ys));
        const ba = mergeRecords(recs(ys), recs(xs));
        expect(ab).toEqual(ba);
        return ab.length <= 1;
      }),
    );
  });
});

describe("화면이 세는 기록", () => {
  const live = entry("2026-11-20");
  const removed = entry("2026-11-21", 3, { deletedAt: "2026-11-22T00:00:00.000Z" });
  const sample = entry("2026-11-22", 4, { isSample: true });

  it("지운 기록과 예시 기록을 빼고 센다", () => {
    expect(countedEntries([live, removed, sample])).toEqual([live]);
  });

  it("id로 찾을 때는 지운 기록만 빼고 예시 기록은 남긴다", () => {
    const byId = activeEntriesById([live, removed, sample]);
    expect([...byId.keys()].sort()).toEqual([live.id, sample.id].sort());
  });
});
