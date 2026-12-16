/**
 * 이 기기의 동기화 상태. 레코드가 아니라 기기에만 두고 계정에 올리지 않는다.
 * - userId: 이 기기 기록의 주인 계정. 동의하면 정해지고, 다른 계정으로 로그인하면 섞지 않는다
 * - cursor: 받기를 이어 갈 서버 커서(정수 문자열)
 * - known: 계정에 있다고 아는 판. `종류:id`마다 `고친 시각|지운 시각`이다. 마지막으로 올렸거나 받은 판이고,
 *   기기 판이 이와 다르면 올린다. 시각 하나로 가르지 않아 기기마다 시계가 달라도 올릴 것을 놓치지 않는다
 * - profileChoices: 마지막으로 맞췄을 때 프로필에서 사람이 정했거나 쌓은 값(도메인 profileChoices). 다른 계정으로 로그인할 때 잃을 것이 있는지 견준다
 * - syncedAt: 마지막으로 동기화를 마친 시각. 없으면 아직 한 번도 다 맞추지 못했다(주인만 적어 둔 상태)
 */
export type SyncState = { userId: string; cursor: string; known: Record<string, string>; profileChoices?: string; syncedAt?: string };

/** 기기 기록의 주인. 상태가 깨져 누구 것인지 알 수 없으면 userId가 null이다 */
export type DeviceOwner = { userId: string | null };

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
  if (v.profileChoices !== undefined && typeof v.profileChoices !== "string") return undefined;
  return { userId: v.userId, cursor: v.cursor, known: { ...v.known }, ...(v.profileChoices !== undefined ? { profileChoices: v.profileChoices } : {}), ...(v.syncedAt !== undefined ? { syncedAt: v.syncedAt } : {}) };
}

/** 저장된 값에서 기기 기록의 주인만 읽는다. 다른 칸이 깨졌어도 주인은 알아낸다. 저장된 값이 없으면 주인이 없다 */
export function parseDeviceOwner(value: unknown): DeviceOwner | undefined {
  if (value === undefined) return undefined;
  const userId = typeof value === "object" && value !== null ? (value as Record<string, unknown>).userId : undefined;
  return { userId: typeof userId === "string" && userId ? userId : null };
}
