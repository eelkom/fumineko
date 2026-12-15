import { PUSH_BATCH_MAX, syncable, syncRecordSchema, toSyncRecord, type SyncKind, type SyncRecord } from "@fumineko/contracts";
import { GIFT_SEGMENT_IDS, joinedProfile, PROFILE_ID, pulledProfiles, pulledWinners, type Profile, type RecordBatch, type RecordMeta } from "@fumineko/domain";
import { reportError } from "@/platform/reportError";
import type { SyncState } from "@/platform/storage/syncState";
import type { WebRepository } from "@/platform/storage/types";
import type { SyncRepository } from "@/platform/supabase/types";

export type SyncOutcome =
  | { status: "synced"; pulled: number; pushed: number }
  /** 계정이 비어 있고 이 기기는 아직 올리기에 동의하지 않았다 */
  | { status: "needs_consent" }
  /** 이 기기 기록의 주인이 다른 계정이다. 섞지 않는다 */
  | { status: "other_account" };

type Local = Record<SyncKind, RecordMeta[]>;
const STORE_OF = { entry: "entries", segment: "segments", timer: "timers", profile: "profiles" } as const satisfies Record<SyncKind, keyof RecordBatch>;
const KINDS = Object.keys(STORE_OF) as SyncKind[];
const keyOf = (kind: SyncKind, r: RecordMeta) => `${kind}:${r.id}`;
const versionOf = (r: RecordMeta) => `${r.updatedAt}|${r.deletedAt ?? ""}`;
/** 모든 기기가 같은 id로 만드는 레코드(프로필, 선물 마디). 처음 계정에 붙는 기기는 이것을 계정 것으로 받는다 */
const SHARED_IDS: ReadonlySet<string> = new Set([PROFILE_ID, ...GIFT_SEGMENT_IDS]);

async function readLocal(repo: WebRepository): Promise<Local> {
  const [entries, segments, timers, profiles] = await Promise.all([repo.entries.getAll(), repo.segments.getAll(), repo.timers.getAll(), repo.profiles.getAll()]);
  return { entry: entries, segment: segments, timer: timers, profile: profiles };
}

async function pullAll(remote: SyncRepository, from: string): Promise<{ records: SyncRecord[]; cursor: string }> {
  const records: SyncRecord[] = [];
  let cursor = from;
  for (;;) {
    const page = await remote.pull(cursor);
    records.push(...page.records);
    cursor = page.cursor;
    if (!page.more) return { records, cursor };
  }
}

/**
 * 받은 레코드 가운데 이기는 것만 기기에 쓰고 쓴 수를 돌려준다.
 * 처음 계정에 붙는 기기는 모든 기기가 같은 id로 만드는 레코드(프로필, 선물 마디)를 계정 것으로 받는다.
 * 기기에서 막 만든 기본 프로필과 선물 마디가 고친 시각이 늦다는 이유로 계정 것을 덮지 않게 한다.
 */
function applyIncoming(repo: WebRepository, received: readonly SyncRecord[], joining: boolean): Promise<number> {
  return repo.exclusive(async () => {
    const local = await readLocal(repo);
    const batch: Partial<Record<keyof RecordBatch, RecordMeta[]>> = {};
    let count = 0;
    for (const kind of KINDS) {
      let incoming = received.filter((r) => r.kind === kind).map((r) => r.body as RecordMeta);
      if (!incoming.length) continue;
      const mine = joining ? local[kind].filter((r) => !SHARED_IDS.has(r.id)) : local[kind];
      // 처음 붙는 기기의 프로필은 계정 것을 따르되, 로그인 전에 그 기기에서 채운 것(마음, 만난 친구, 단골 상자, 결제한 적)은 더한다
      if (joining && kind === "profile") {
        const device = new Map((local.profile as Profile[]).map((p) => [p.id, p]));
        incoming = (incoming as Profile[]).map((r) => joinedProfile(r, device.get(r.id)));
      }
      // 프로필은 마당과 설정을 칸별로 합친다. 한 기기가 마당을 여는 사이 다른 기기에서 바꾼 설정이 지워지지 않게 한다
      const winners = kind === "profile" ? pulledProfiles(mine as Profile[], incoming as Profile[]) : pulledWinners(mine, incoming);
      if (!winners.length) continue;
      batch[STORE_OF[kind]] = winners;
      count += winners.length;
    }
    // 본문은 받을 때 종류마다 계약 스키마(도메인 스키마)로 검사했다
    if (count) await repo.write(batch as unknown as RecordBatch);
    return count;
  });
}

/**
 * 계정에 있다고 아는 판과 다른 기기 레코드를 올릴 묶음으로 만든다. 예시 데이터는 올리지 않는다.
 * 계약에 맞지 않는 레코드는 묶음 전체를 막지 않게 따로 돌려준다. 부르는 쪽이 아는 판으로 적어 다시 시도하지 않는다.
 */
function collectOutgoing(local: Local, known: Record<string, string>): { outgoing: SyncRecord[]; unsendable: [key: string, version: string][] } {
  const outgoing: SyncRecord[] = [];
  const unsendable: [string, string][] = [];
  for (const kind of KINDS) {
    for (const record of syncable(local[kind])) {
      if (known[keyOf(kind, record)] === versionOf(record)) continue;
      const parsed = syncRecordSchema.safeParse(toSyncRecord(kind, record as never));
      if (parsed.success) outgoing.push(parsed.data);
      else unsendable.push([keyOf(kind, record), versionOf(record)]);
    }
  }
  return { outgoing, unsendable };
}

/**
 * 기기와 계정을 한 번 맞춘다. 받기를 먼저 하고 올리기를 뒤에 한다.
 * - 받기: 커서 뒤의 레코드를 받아, 늦게 고친 쪽(같으면 지운 쪽, 그것도 같으면 서버 것)만 기기에 쓴다.
 * - 올리기: 계정에 있다고 아는 판과 다른 레코드를 올린다. 처음이면 받은 것과 같은 판을 빼고 모두 올린다.
 * 실패하면 예외를 던지고 동기화 상태는 그대로다. 다음 번에 같은 레코드를 다시 보낸다.
 * 같은 기기에서 겹쳐 부르지 않는다(부르는 쪽이 줄을 세운다).
 * isCurrent가 거짓이 되면(로그아웃, 다른 계정) 기기에 쓰기, 올리기, 상태 쓰기를 더 하지 않고 멈춘다.
 */
export async function runSync({ repo, remote, userId, now, consent = false, onLocalChanged, isCurrent = () => true }: {
  repo: WebRepository;
  remote: SyncRepository;
  userId: string;
  now: () => Date;
  /** 올리기에 방금 동의했다 */
  consent?: boolean;
  /** 받은 레코드를 기기에 썼다. 스토어가 다시 읽는다 */
  onLocalChanged: () => void | Promise<void>;
  isCurrent?: () => boolean;
}): Promise<SyncOutcome> {
  const state = await repo.syncState.get();
  if (state && state.userId !== userId) return { status: "other_account" };
  const joining = !state;
  const pulled = await pullAll(remote, state?.cursor ?? "0");
  // 계정에 레코드가 있으면 다른 기기에서 이미 동의한 것이다
  const awaitingConsent = joining && !consent && pulled.records.length === 0;
  if (awaitingConsent) return { status: "needs_consent" };

  const stop = (): SyncOutcome => ({ status: "synced", pulled: 0, pushed: 0 });
  if (!isCurrent()) return stop();
  const known = { ...(state?.known ?? {}) };
  for (const r of pulled.records) known[keyOf(r.kind, r.body)] = versionOf(r.body);
  const written = pulled.records.length ? await applyIncoming(repo, pulled.records, joining) : 0;
  if (written) await onLocalChanged();

  const { outgoing, unsendable } = collectOutgoing(await readLocal(repo), known);
  if (unsendable.length) reportError(new Error(`sync push: ${unsendable.length} unsendable record(s)`));
  for (let i = 0; i < outgoing.length; i += PUSH_BATCH_MAX) {
    if (!isCurrent()) return stop();
    await remote.push(outgoing.slice(i, i + PUSH_BATCH_MAX));
  }
  for (const r of outgoing) known[keyOf(r.kind, r.body)] = versionOf(r.body);
  for (const [key, version] of unsendable) known[key] = version;

  const next: SyncState = { userId, cursor: pulled.cursor, known, syncedAt: now().toISOString() };
  if (isCurrent()) await repo.syncState.put(next);
  return { status: "synced", pulled: written, pushed: outgoing.length };
}
