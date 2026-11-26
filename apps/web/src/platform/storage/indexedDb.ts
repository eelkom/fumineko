import { entrySchema, profileSchema, segmentSchema, timerSessionSchema, type Entry, type Profile, type RecordBatch, type Segment, type TimerSession } from "@nobinobi/domain";
import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { reportError } from "@/platform/reportError";
import { createMutex } from "./mutex";
import type { WebRepository } from "./types";

interface Schema extends DBSchema {
  entries: { key: string; value: Entry };
  segments: { key: string; value: Segment };
  timers: { key: string; value: TimerSession };
  profiles: { key: string; value: Profile };
}
type StoreName = "entries" | "segments" | "timers" | "profiles";

type Parser<T> = { parse(value: unknown): T; safeParse(value: unknown): { success: true; data: T } | { success: false } };
const SCHEMAS: { [K in StoreName]: Parser<Schema[K]["value"]> } = {
  entries: entrySchema,
  segments: segmentSchema,
  timers: timerSessionSchema,
  profiles: profileSchema,
};
const STORES = Object.keys(SCHEMAS) as StoreName[];

/**
 * DB 이름은 서비스 이름과 무관하게 고정한다. 이름을 바꾸려면 옛 DB를 복사하는 마이그레이션이 필요하기 때문이다.
 * 탭 알림 채널과 쓰기 잠금 이름은 이 이름에서 만든다.
 */
export const DB_NAME = "app-data";

/**
 * 버전마다 한 단계. 버전 N으로 올리는 단계는 UPGRADES[N - 1]이고, 이미 지난 단계는 다시 돌지 않는다.
 * store 구조뿐 아니라 레코드 모양이 바뀌어도(필드 하나 추가도) 버전을 올린다. 그래야 옛 코드를 띄운 탭이
 * blocking으로 닫혀, 모르는 필드를 지운 채 레코드를 다시 쓰는 일을 막는다.
 */
export const UPGRADES: ((db: IDBPDatabase<Schema>) => void)[] = [
  (db) => {
    for (const store of ["entries", "segments", "timers"] as const) db.createObjectStore(store, { keyPath: "id" });
  },
  (db) => {
    db.createObjectStore("profiles", { keyPath: "id" });
  },
  // 프로필 레코드 모양(쪽지 끄기)에 맞춘 버전. store는 그대로이고, 옛 모양으로 쓰는 탭을 닫기 위해 버전만 올린다
  () => {},
  // 프로필 레코드 모양(지어 준 이름, 환영, 이름 칸)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
];
export const DB_VERSION = UPGRADES.length;

/**
 * 브라우저 IndexedDB 저장소. 레코드 하나가 행 하나라 여러 탭이 서로의 쓰기를 덮지 않는다.
 * 쓰기는 스키마로 먼저 검사하고 한 트랜잭션으로 넣는다. 다 쓴 뒤 BroadcastChannel로 다른 탭에 알린다.
 */
export async function openIndexedDbRepository(name = DB_NAME, options: { onBlocking?: () => void } = {}): Promise<WebRepository> {
  const db = await openDB<Schema>(name, DB_VERSION, {
    upgrade(database, oldVersion) {
      for (let v = oldVersion; v < DB_VERSION; v++) UPGRADES[v]?.(database);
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
    profiles: { getAll: () => read("profiles"), put: (profiles) => write({ profiles }) },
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
