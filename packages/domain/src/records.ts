import type { DomainDeps } from "./deps";
import type { Entry, RecordMeta } from "./schema";

export function newMeta({ now, uuid }: Pick<DomainDeps, "now" | "uuid">): RecordMeta {
  const at = now().toISOString();
  return { id: uuid(), createdAt: at, updatedAt: at };
}

export function touch<T extends RecordMeta>(record: T, patch: Partial<Omit<T, keyof RecordMeta>>, now: Date): T {
  return { ...record, ...patch, updatedAt: now.toISOString() };
}

/** 지우면 레코드를 없애지 않고 표시만 남긴다. 다른 기기가 지운 것을 알아야 하기 때문이다. 이미 지웠으면 그대로 둔다. */
export function softDelete<T extends RecordMeta>(record: T, now: Date): T {
  if (record.deletedAt !== undefined) return record;
  const at = now.toISOString();
  return { ...record, deletedAt: at, updatedAt: at };
}

export const isActive = (r: RecordMeta): boolean => r.deletedAt === undefined;

/** 키 순서와 무관한 직렬화. 동률을 어느 기기에서나 같게 가르는 데 쓴다. */
const stable = (r: object) => JSON.stringify(r, Object.keys(r).sort());

/** b가 a를 이기는가. updatedAt이 늦은 쪽, 같으면 지운 쪽(되살아나지 않게), 그래도 같으면 직렬화 값이 큰 쪽. */
function wins(b: RecordMeta, a: RecordMeta): boolean {
  const diff = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
  if (diff !== 0) return diff > 0;
  if ((b.deletedAt === undefined) !== (a.deletedAt === undefined)) return b.deletedAt !== undefined;
  return stable(b) > stable(a);
}

/** 같은 id를 하나로 합친다. 어느 순서로 합쳐도 같은 결과가 나온다. */
export function mergeRecords<T extends RecordMeta>(a: readonly T[], b: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const r of [...a, ...b]) {
    const cur = byId.get(r.id);
    if (!cur || wins(r, cur)) byId.set(r.id, r);
  }
  return [...byId.values()];
}

/** a가 b보다 확실히 앞서는가. updatedAt이 늦거나, 같은데 a만 지웠다. 완전히 같은 시각과 상태면 아니다 */
function strictlyNewer(a: RecordMeta, b: RecordMeta): boolean {
  const diff = Date.parse(a.updatedAt) - Date.parse(b.updatedAt);
  if (diff !== 0) return diff > 0;
  return a.deletedAt !== undefined && b.deletedAt === undefined;
}

/**
 * 계정에서 받은 레코드 가운데 기기에 새로 쓸 것. 늦게 고친 쪽, 같으면 지운 쪽이 이긴다(서버와 같은 규칙).
 * 시각도 지운 상태도 같으면 받은 쪽(서버)을 따른다. 서버는 직렬화 비교를 하지 않으므로 기기가 맞춰야 두 기기가 같아진다.
 * 기기와 똑같은 레코드는 돌려주지 않는다.
 */
export function pulledWinners<T extends RecordMeta>(local: readonly T[], remote: readonly T[]): T[] {
  const incoming = new Map<string, T>();
  for (const r of remote) {
    const cur = incoming.get(r.id);
    if (!cur || strictlyNewer(r, cur)) incoming.set(r.id, r);
  }
  const mine = new Map(local.map((r) => [r.id, r]));
  return [...incoming.values()].filter((r) => {
    const cur = mine.get(r.id);
    return !cur || (!strictlyNewer(cur, r) && stable(cur) !== stable(r));
  });
}

/** 화면이 세는 기록: 지운 기록과 예시 기록을 뺀다 */
export const countedEntries = (entries: readonly Entry[]): Entry[] => entries.filter((e) => isActive(e) && !e.isSample);

/** 지운 기록을 뺀 기록을 id로 찾는다(마디가 가리키는 기록. 예시 마디도 제 기록을 찾는다) */
export const activeEntriesById = (entries: readonly Entry[]) => new Map(entries.filter(isActive).map((e) => [e.id, e]));
