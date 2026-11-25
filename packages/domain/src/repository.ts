import type { Entry, Profile, RecordMeta, Segment, TimerSession } from "./schema";

/**
 * 플랫폼마다 구현하는 저장소(웹 IndexedDB, 앱 SQLite). 레코드 단위로 쓰므로
 * 여러 탭이나 기기가 서로의 쓰기를 덮지 않는다. 지운 레코드도 표시를 단 채 돌려준다.
 */
export interface RecordStore<T extends RecordMeta> {
  getAll(): Promise<T[]>;
  /** 같은 id는 덮어쓴다. 여러 개를 한 트랜잭션으로 쓴다. */
  put(records: readonly T[]): Promise<void>;
}

export interface RecordBatch {
  entries?: readonly Entry[];
  segments?: readonly Segment[];
  timers?: readonly TimerSession[];
  profiles?: readonly Profile[];
}

export interface Repository {
  entries: RecordStore<Entry>;
  segments: RecordStore<Segment>;
  timers: RecordStore<TimerSession>;
  profiles: RecordStore<Profile>;
  /**
   * 여러 종류의 레코드를 한 트랜잭션으로 쓴다. 기록과 그 마디처럼 함께 생기는 레코드는 이것으로 쓴다.
   * 하나라도 실패하면 아무것도 쓰지 않는다.
   */
  write(batch: RecordBatch): Promise<void>;
}
