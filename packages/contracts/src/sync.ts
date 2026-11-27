import { entrySchema, profileSchema, segmentSchema, timerSessionSchema, type Entry, type Profile, type RecordMeta, type Segment, type TimerSession } from "@fumineko/domain";
import * as z from "zod/mini";

/**
 * 기기와 계정 사이에 주고받는 단위. 레코드 본문(body)은 도메인 스키마 그대로이고,
 * 서버가 본문을 열지 않고도 고를 수 있게 종류, id, 고친 시각, 지운 시각을 위로 꺼낸다.
 * 같은 레코드가 양쪽에서 바뀌면 고친 시각이 늦은 쪽, 같으면 지운 쪽을 남긴다.
 * 그것도 같으면 서버에 이미 있는 쪽을 두고, 기기는 받은 서버 값을 따른다(서버는 도메인 mergeRecords의 직렬화 비교를 하지 않는다).
 */
export const SYNC_KINDS = ["entry", "segment", "timer", "profile"] as const;
export type SyncKind = (typeof SYNC_KINDS)[number];

/** 본문 암호화 방식. 지금은 암호화하지 않는다(기기 안 암호화는 앱 출시 때 선택형으로 검토) */
export const ENCRYPTIONS = ["none"] as const;

/** 한 번에 올리는 레코드 수의 상한. 넘으면 나눠 올린다. 서버 push_records도 같은 상한을 둔다 */
export const PUSH_BATCH_MAX = 200;
/** 한 번에 받는 레코드 수 */
export const PULL_PAGE_SIZE = 500;

// 서버(마이크로초)와 기기(밀리초)가 같은 값으로 비교하도록 밀리초까지만 받는다
const timestamp = z.iso.datetime({ precision: 3 });
const head = {
  id: z.string().check(z.minLength(1)),
  updatedAt: timestamp,
  deletedAt: z.optional(timestamp),
  enc: z.enum(ENCRYPTIONS),
};
// 위로 꺼낸 칸이 본문과 같아야 한다(서버가 본문 대신 이 칸으로 충돌을 가른다)
type Head = { id: string; updatedAt: string; deletedAt?: string | undefined; body: RecordMeta };
const sameHead = (r: Head) => r.id === r.body.id && r.updatedAt === r.body.updatedAt && r.deletedAt === r.body.deletedAt;

export const syncRecordSchema = z
  .discriminatedUnion("kind", [
    z.object({ kind: z.literal("entry"), ...head, body: entrySchema }),
    z.object({ kind: z.literal("segment"), ...head, body: segmentSchema }),
    z.object({ kind: z.literal("timer"), ...head, body: timerSessionSchema }),
    z.object({ kind: z.literal("profile"), ...head, body: profileSchema }),
  ])
  .check(z.refine((r) => sameHead(r)));
export type SyncRecord = z.infer<typeof syncRecordSchema>;

type BodyOf = { entry: Entry; segment: Segment; timer: TimerSession; profile: Profile };

/** 레코드 하나를 동기화 단위로 바꾼다 */
export function toSyncRecord<K extends SyncKind>(kind: K, body: BodyOf[K]): SyncRecord {
  return {
    kind,
    id: body.id,
    updatedAt: body.updatedAt,
    ...(body.deletedAt ? { deletedAt: body.deletedAt } : {}),
    enc: "none",
    body,
  } as SyncRecord;
}

/** 계정에 올릴 수 있는 레코드. 예시 데이터는 올리지 않는다 */
export const syncable = <T extends RecordMeta & { isSample?: boolean | undefined }>(records: readonly T[]): T[] => records.filter((r) => !r.isSample);

export const pushRequestSchema = z.object({ records: z.array(syncRecordSchema).check(z.maxLength(PUSH_BATCH_MAX)) });
export type PushRequest = z.infer<typeof pushRequestSchema>;
/** 올리기 응답. 서버가 반영한 레코드 수다. 받기 커서로 쓰지 않는다(그사이 다른 기기가 올린 것을 건너뛴다) */
export type PushResponse = { applied: number };

/** 받기 응답. 커서는 서버가 매기는 단조 증가 정수를 문자열로 준다(큰 수를 잃지 않게) */
export const pullResponseSchema = z.object({ records: z.array(syncRecordSchema), cursor: z.string().check(z.regex(/^\d+$/)) });
export type PullResponse = z.infer<typeof pullResponseSchema>;
