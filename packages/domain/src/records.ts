import type { DomainDeps } from "./deps";
import type { RecordMeta } from "./schema";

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
