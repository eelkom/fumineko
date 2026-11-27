import { createEntry, createSegment, type DomainDeps } from "@fumineko/domain";
import { describe, expect, it } from "vitest";
import { ENCRYPTIONS, PUSH_BATCH_MAX, SYNC_KINDS, pullResponseSchema, pushRequestSchema, syncable, syncRecordSchema, toSyncRecord } from "../src";

let n = 0;
const deps: DomainDeps = { now: () => new Date(2026, 10, 27, 21), uuid: () => `20000000-0000-4000-8000-${String(++n).padStart(12, "0")}` };

describe("동기화 계약", () => {
  it("AC-11 레코드를 동기화 단위로 바꾸면 id와 고친 시각이 위로 나오고 암호화 방식 칸은 없음이다", () => {
    const entry = createEntry(deps, { mood: 4, note: "산책" });
    const record = toSyncRecord("entry", entry);
    expect(record).toEqual({ kind: "entry", id: entry.id, updatedAt: entry.updatedAt, enc: "none", body: entry });
    expect(syncRecordSchema.parse(record)).toEqual(record);
  });

  it("AC-5 지운 레코드는 지운 시각을 함께 보낸다", () => {
    const seg = { ...createSegment(deps, { source: "gift" }), deletedAt: "2026-11-27T13:00:00.000Z" };
    expect(toSyncRecord("segment", seg)).toMatchObject({ deletedAt: "2026-11-27T13:00:00.000Z" });
  });

  it("종류와 본문이 맞지 않거나 암호화 방식이 정해진 값이 아니면 거절한다", () => {
    const entry = createEntry(deps, { mood: 3 });
    expect(syncRecordSchema.safeParse({ ...toSyncRecord("entry", entry), kind: "segment" }).success).toBe(false);
    expect(syncRecordSchema.safeParse({ ...toSyncRecord("entry", entry), enc: "aes" }).success).toBe(false);
    expect(syncRecordSchema.safeParse({ ...toSyncRecord("entry", entry), id: "other" }).success).toBe(false);
  });

  it("AC-4 예시 데이터는 올리지 않는다", () => {
    const real = createEntry(deps, { mood: 3 });
    const sample = { ...createEntry(deps, { mood: 5 }), isSample: true as const };
    expect(syncable([real, sample])).toEqual([real]);
  });

  it("AC-9 받기 응답의 커서는 서버가 매긴 정수 문자열이고, 올리기는 한 번에 정한 수까지다", () => {
    expect(pullResponseSchema.safeParse({ records: [], cursor: "42" }).success).toBe(true);
    expect(pullResponseSchema.safeParse({ records: [], cursor: "-1" }).success).toBe(false);
    const entry = createEntry(deps, { mood: 3 });
    const many = Array.from({ length: PUSH_BATCH_MAX + 1 }, () => toSyncRecord("entry", entry));
    expect(pushRequestSchema.safeParse({ records: many }).success).toBe(false);
    expect(pushRequestSchema.safeParse({ records: many.slice(1) }).success).toBe(true);
  });

  it("밀리초보다 정밀한 시각은 받지 않는다", () => {
    const entry = createEntry(deps, { mood: 3 });
    const fine = { ...entry, updatedAt: "2026-11-27T12:00:00.000001Z" };
    expect(syncRecordSchema.safeParse(toSyncRecord("entry", fine)).success).toBe(false);
  });
});
