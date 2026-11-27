/**
 * 이 기기의 동기화 상태. 레코드가 아니라 기기에만 두고 계정에 올리지 않는다.
 * - userId: 이 기기 기록의 주인 계정. 동의하면 정해지고, 다른 계정으로 로그인하면 섞지 않는다
 * - cursor: 받기를 이어 갈 서버 커서(정수 문자열)
 * - known: 계정에 있다고 아는 판. `종류:id`마다 `고친 시각|지운 시각`이다. 마지막으로 올렸거나 받은 판이고,
 *   기기 판이 이와 다르면 올린다. 시각 하나로 가르지 않아 기기마다 시계가 달라도 올릴 것을 놓치지 않는다
 * - syncedAt: 마지막으로 동기화를 마친 시각
 */
export type SyncState = { userId: string; cursor: string; known: Record<string, string>; syncedAt?: string };

const isIso = (v: unknown): v is string => typeof v === "string" && !Number.isNaN(Date.parse(v));
const isStringMap = (v: unknown): v is Record<string, string> =>
  typeof v === "object" && v !== null && !Array.isArray(v) && Object.values(v).every((x) => typeof x === "string");

/** 저장된 값을 읽는다. 모양이 다르면 없는 것으로 본다(처음부터 다시 받는다) */
export function parseSyncState(value: unknown): SyncState | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const v = value as Record<string, unknown>;
  if (typeof v.userId !== "string" || !v.userId || typeof v.cursor !== "string" || !/^\d+$/.test(v.cursor)) return undefined;
  if (!isStringMap(v.known)) return undefined;
  if (v.syncedAt !== undefined && !isIso(v.syncedAt)) return undefined;
  return { userId: v.userId, cursor: v.cursor, known: { ...v.known }, ...(v.syncedAt !== undefined ? { syncedAt: v.syncedAt } : {}) };
}
