import type { Entry, RecordMeta, Segment, TimerSession } from "./schema";

/**
 * 플랫폼마다 구현하는 저장소(웹 IndexedDB, 앱 SQLite). 레코드 단위로 쓰므로
 * 여러 탭이나 기기가 서로의 쓰기를 덮지 않는다. 지운 레코드도 표시를 단 채 돌려준다.
 */
export interface RecordStore<T extends RecordMeta> {
  getAll(): Promise<T[]>;
  /** 같은 id는 덮어쓴다. 여러 개를 한 트랜잭션으로 쓴다. */
  put(records: readonly T[]): Promise<void>;
}

export interface Repository {
  entries: RecordStore<Entry>;
  segments: RecordStore<Segment>;
  timers: RecordStore<TimerSession>;
}
