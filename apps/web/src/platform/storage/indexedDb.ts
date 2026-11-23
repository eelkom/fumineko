import { entrySchema, segmentSchema, timerSessionSchema, type Entry, type RecordBatch, type Segment, type TimerSession } from "@nobinobi/domain";
import { openDB, type DBSchema } from "idb";
import { reportError } from "@/platform/reportError";
import { createMutex } from "./mutex";
import type { WebRepository } from "./types";

interface Schema extends DBSchema {
  entries: { key: string; value: Entry };
  segments: { key: string; value: Segment };
  timers: { key: string; value: TimerSession };
}
type StoreName = "entries" | "segments" | "timers";

type Parser<T> = { parse(value: unknown): T; safeParse(value: unknown): { success: true; data: T } | { success: false } };
const SCHEMAS: { [K in StoreName]: Parser<Schema[K]["value"]> } = {
  entries: entrySchema,
  segments: segmentSchema,
  timers: timerSessionSchema,
};
const STORES = Object.keys(SCHEMAS) as StoreName[];

/**
 * 브라우저 IndexedDB 저장소. 레코드 하나가 행 하나라 여러 탭이 서로의 쓰기를 덮지 않는다.
 * 쓰기는 스키마로 먼저 검사하고 한 트랜잭션으로 넣는다. 다 쓴 뒤 BroadcastChannel로 다른 탭에 알린다.
 */
export async function openIndexedDbRepository(name = "nobinobi", options: { onBlocking?: () => void } = {}): Promise<WebRepository> {
  const db = await openDB<Schema>(name, 1, {
    upgrade(database) {
      for (const store of STORES) database.createObjectStore(store, { keyPath: "id" });
    },
    // 다른 탭이 새 버전으로 올리려 하면 이 연결을 닫아 막지 않는다. 화면은 새로고침을 안내한다
    blocking() {
      db.close();
      options.onBlocking?.();
    },
  });
  const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(`${name}:records`);
  const inTab = createMutex();
  const lockName = `${name}:write`;

  async function read<K extends StoreName>(store: K): Promise<Schema[K]["value"][]> {
    const rows = await db.getAll(store);
    const ok: Schema[K]["value"][] = [];
    let bad = 0;
    for (const row of rows) {
      const parsed = SCHEMAS[store].safeParse(row);
      if (parsed.success) ok.push(parsed.data);
      else bad++;
    }
    // 읽지 못한 행은 지우지 않고 남겨 둔다. 본문은 보내지 않고 개수만 알린다
    if (bad) reportError(new Error(`${store}: ${bad} unreadable record(s)`));
    return ok;
  }

  async function write(batch: RecordBatch): Promise<void> {
    const parts = STORES.flatMap((store) => (batch[store] ?? []).map((record) => ({ store, value: SCHEMAS[store].parse(record) })));
    if (!parts.length) return;
    const tx = db.transaction([...new Set(parts.map((p) => p.store))], "readwrite");
    await Promise.all([...parts.map((p) => tx.objectStore(p.store).put(p.value as never)), tx.done]);
    channel?.postMessage("changed");
  }

  return {
    entries: { getAll: () => read("entries"), put: (entries) => write({ entries }) },
    segments: { getAll: () => read("segments"), put: (segments) => write({ segments }) },
    timers: { getAll: () => read("timers"), put: (timers) => write({ timers }) },
    write,
    subscribe(onExternalChange) {
      if (!channel) return () => {};
      const listener = () => onExternalChange();
      channel.addEventListener("message", listener);
      return () => channel.removeEventListener("message", listener);
    },
    exclusive(fn) {
      // Web Locks가 있으면 탭 사이까지, 없으면 이 탭 안에서만 하나씩 실행한다
      const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
      return locks ? locks.request(lockName, fn) : inTab(fn);
    },
    close() {
      channel?.close();
      db.close();
    },
  };
}
