import { createEntry, type DomainDeps } from "@fumineko/domain";
import { describe, expect, it } from "vitest";
import { rowsToPage } from "./rows";

const deps: DomainDeps = { now: () => new Date("2026-11-27T10:00:00.000Z"), uuid: () => "40000000-0000-4000-8000-000000000001" };

describe("받은 행 읽기", () => {
  it("AC-5 머리 칸을 본문에서 다시 만들고 커서는 마지막 행의 seq다", () => {
    const entry = createEntry(deps, { mood: 4, note: "산책" });
    const page = rowsToPage([{ kind: "entry", body: entry, seq: 7 }], "3", 500);
    expect(page).toEqual({ records: [{ kind: "entry", id: entry.id, updatedAt: entry.updatedAt, enc: "none", body: entry }], cursor: "7", more: false, skipped: 0 });
  });

  it("AC-11 계약에 맞지 않는 행은 건너뛰고 수만 돌려주며, 커서는 그 행을 지나간다", () => {
    const page = rowsToPage([{ kind: "entry", body: { id: "x", note: "비밀" }, seq: "9" }], "3", 500);
    expect(page).toEqual({ records: [], cursor: "9", more: false, skipped: 1 });
  });

  it("한 쪽이 가득 차면 이어서 받고, 행이 없으면 커서를 그대로 둔다", () => {
    const entry = createEntry(deps, { mood: 2 });
    expect(rowsToPage([{ kind: "entry", body: entry, seq: 1 }], "0", 1).more).toBe(true);
    expect(rowsToPage([], "12", 1)).toEqual({ records: [], cursor: "12", more: false, skipped: 0 });
  });
});
