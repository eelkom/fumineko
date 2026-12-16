import { entrySchema, profileSchema, segmentSchema, timerSessionSchema, type RecordBatch, type RecordMeta, type RecordStore } from "@fumineko/domain";
import { createMutex } from "./mutex";
import type { SyncState } from "./syncState";
import type { WebRepository } from "./types";

/** 테스트와 Storybook에서 쓰는 메모리 저장소. 시드로 원하는 화면 상태를 바로 만든다. 쓰기는 IndexedDB와 같은 스키마로 검사한다 */
export function createMemoryRepository(seed: RecordBatch = {}): WebRepository {
  const tables = {
    entries: new Map((seed.entries ?? []).map((r) => [r.id, r])),
    segments: new Map((seed.segments ?? []).map((r) => [r.id, r])),
    timers: new Map((seed.timers ?? []).map((r) => [r.id, r])),
    profiles: new Map((seed.profiles ?? []).map((r) => [r.id, r])),
  };
  let sync: SyncState | undefined;
  const store = <T extends RecordMeta>(table: Map<string, T>): RecordStore<T> => ({
    getAll: async () => [...table.values()],
    put: async (records) => records.forEach((r) => table.set(r.id, r)),
  });
  return {
    entries: store(tables.entries),
    segments: store(tables.segments),
    timers: store(tables.timers),
    profiles: store(tables.profiles),
    async write(batch) {
      const entries = (batch.entries ?? []).map((r) => entrySchema.parse(r));
      const segments = (batch.segments ?? []).map((r) => segmentSchema.parse(r));
      const timers = (batch.timers ?? []).map((r) => timerSessionSchema.parse(r));
      const profiles = (batch.profiles ?? []).map((r) => profileSchema.parse(r));
      entries.forEach((r) => tables.entries.set(r.id, r));
      segments.forEach((r) => tables.segments.set(r.id, r));
      timers.forEach((r) => tables.timers.set(r.id, r));
      profiles.forEach((r) => tables.profiles.set(r.id, r));
    },
    hasUnreadable: async () => false,
    syncState: {
      get: async () => sync,
      owner: async () => sync && { userId: sync.userId },
      put: async (state) => {
        sync = { ...state };
      },
      clear: async () => {
        sync = undefined;
      },
    },
    async clearAll() {
      Object.values(tables).forEach((t) => t.clear());
      sync = undefined;
    },
    subscribe: () => () => {},
    exclusive: createMutex(),
    close: () => {},
  };
}
