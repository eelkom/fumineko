import { entrySchema, migrateLegacyCharacters, profileSchema, segmentSchema, timerSessionSchema, type Entry, type Profile, type RecordBatch, type Segment, type TimerSession } from "@fumineko/domain";
import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from "idb";
import { reportError } from "@/platform/reportError";
import { createMutex } from "./mutex";
import { parseDeviceOwner, parseSyncState, type SyncState } from "./syncState";
import type { WebRepository } from "./types";

interface Schema extends DBSchema {
  entries: { key: string; value: Entry };
  segments: { key: string; value: Segment };
  timers: { key: string; value: TimerSession };
  profiles: { key: string; value: Profile };
  sync: { key: string; value: SyncState };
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
type UpgradeTx = IDBPTransaction<Schema, (StoreName | "sync")[], "versionchange">;
export const UPGRADES: ((db: IDBPDatabase<Schema>, tx: UpgradeTx) => void | Promise<void>)[] = [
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
  // 친구 캐릭터 id를 새 이름으로 바꾼 버전. 옛 id로 저장된 프로필을 같은 업그레이드 트랜잭션 안에서 새 id로 옮긴다
  async (_db, tx) => {
    const store = tx.objectStore("profiles");
    for (const row of await store.getAll()) {
      const moved = migrateLegacyCharacters(row);
      if (moved !== row) await store.put(moved);
    }
  },
  // 기록 레코드 모양(간직한 쪽지, 1년 뒤 받기)에 맞춘 버전. store는 그대로이고 옛 모양으로 쓰는 탭을 닫기 위해 버전만 올린다
  () => {},
  // 프로필 레코드 모양(1년 배달 끄기)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 프로필 레코드 모양(오늘은 쉬기를 누른 날)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 계정 동기화 상태를 두는 store. 값 하나(SYNC_KEY)만 쓴다
  (db) => {
    db.createObjectStore("sync");
  },
  // 프로필 레코드 모양(로그인 권유가 보인 날, 보인 수, 닫은 날)에 맞춘 버전. store는 그대로이고 옛 탭만 닫는다
  () => {},
  // 프로필 레코드 모양(옮기기 안내가 보인 날, 앱 소식 알림을 신청한 날)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 프로필 레코드 모양(후미네 마당 상태)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 프로필 레코드 모양(오늘 후미네 기록, 그날 처음 말을 건넨 날)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 프로필 레코드 모양(설정 고친 시각, 마당 고친 시각)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 프로필 레코드 모양(첫 답장 뒤 단골 카드가 온 날과 닫았는지, 로그인 직후 앱 안내가 보인 날)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 프로필 레코드 모양(마당의 짧은 후미가 입은 옷)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 프로필 레코드 모양(고른 마당 테마)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
  // 프로필 레코드 모양(단골 상자, 계절 선물, 결제한 적)에 맞춘 버전. 마찬가지로 버전만 올린다
  () => {},
];
const SYNC_KEY = "state";
export const DB_VERSION = UPGRADES.length;

/**
 * from 버전에서 DB_VERSION까지 단계를 차례로 돈다. 동기 단계는 바로 돌고, 단계가 Promise를 내면 다음 단계는 그 뒤에 돈다.
 * 단계가 실패하면 업그레이드 트랜잭션을 되돌려 DB를 옛 버전 그대로 두고, 여는 쪽은 실패를 받는다.
 */
export function runUpgrades(db: IDBPDatabase<Schema>, tx: UpgradeTx, from: number, to = DB_VERSION): void {
  let pending: Promise<void> | undefined;
  for (let v = from; v < to; v++) {
    const step = UPGRADES[v];
    if (!step) continue;
    pending = pending ? pending.then(() => step(db, tx)) : (step(db, tx) ?? undefined);
  }
  pending?.catch((error: unknown) => {
    reportError(error instanceof Error ? error : new Error(String(error)));
    // 되돌리면 tx.done도 실패한다. 여는 쪽은 openDB의 실패로 받으므로 여기서는 삼킨다
    tx.done.catch(() => {});
    try {
      tx.abort();
    } catch {
      // 요청 실패로 이미 되돌려진 트랜잭션이다
    }
  });
}

/**
 * 브라우저 IndexedDB 저장소. 레코드 하나가 행 하나라 여러 탭이 서로의 쓰기를 덮지 않는다.
 * 쓰기는 스키마로 먼저 검사하고 한 트랜잭션으로 넣는다. 다 쓴 뒤 BroadcastChannel로 다른 탭에 알린다.
 */
export async function openIndexedDbRepository(name = DB_NAME, options: { onBlocking?: () => void } = {}): Promise<WebRepository> {
  const db = await openDB<Schema>(name, DB_VERSION, {
    // 단계의 요청은 모두 업그레이드 트랜잭션에 묶여, 트랜잭션이 끝나야 DB가 열린다
    upgrade(database, oldVersion, _newVersion, transaction) {
      runUpgrades(database, transaction, oldVersion);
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
    async hasUnreadable() {
      const rows = await Promise.all(STORES.map(async (store) => (await db.getAll(store)).some((row) => !SCHEMAS[store].safeParse(row).success)));
      return rows.includes(true);
    },
    syncState: {
      get: async () => parseSyncState(await db.get("sync", SYNC_KEY)),
      owner: async () => parseDeviceOwner(await db.get("sync", SYNC_KEY)),
      put: async (state) => {
        await db.put("sync", state, SYNC_KEY);
      },
      clear: () => db.delete("sync", SYNC_KEY),
    },
    async clearAll() {
      const tx = db.transaction([...STORES, "sync"], "readwrite");
      await Promise.all([...STORES.map((store) => tx.objectStore(store).clear()), tx.objectStore("sync").clear(), tx.done]);
      channel?.postMessage("changed");
    },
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
