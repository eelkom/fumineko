import { PULL_PAGE_SIZE, syncRecordSchema, toSyncRecord, type SyncKind, type SyncRecord } from "@fumineko/contracts";
import type { PullPage } from "./types";

/** 서버 표에서 받은 행. 머리 칸(시각)은 서버 표기가 계약과 달라 받지 않고 본문에서 다시 만든다 */
export type PulledRow = { kind: string; body: unknown; seq: number | string };

/**
 * 받은 행을 계약의 레코드로 바꾼다. 계약에 맞지 않는 행은 건너뛰고 그 수를 skipped로 돌려준다.
 * 커서는 건너뛴 행까지 넘어가, 같은 행에서 멈추지 않는다.
 */
export function rowsToPage(rows: readonly PulledRow[], cursor: string, pageSize = PULL_PAGE_SIZE): PullPage & { skipped: number } {
  const records: SyncRecord[] = [];
  let bad = 0;
  let last = cursor;
  for (const row of rows) {
    last = String(row.seq);
    const record = syncRecordSchema.safeParse(toSyncRecord(row.kind as SyncKind, row.body as never));
    if (record.success) records.push(record.data);
    else bad++;
  }
  return { records, cursor: last, more: rows.length >= pageSize, skipped: bad };
}
