import * as z from "zod/mini";
import type { Handoff } from "./handoff";
import { entrySchema, segmentSchema } from "./schema";

/** 이어받기 글자의 가장 긴 길이. 한 줄 기록을 끝까지 채운 봉투 하나가 넉넉히 들어간다 */
export const HANDOFF_MAX_LENGTH = 8000;

/** 지운 것도 예시도 아닌 레코드만 받는다 */
const isLive = (r: { deletedAt?: string | undefined; isSample?: boolean | undefined }) => r.deletedAt === undefined && r.isSample !== true;

// 기록과 마디는 시계를 따로 읽어 자정 경계에서 날짜가 갈릴 수 있으므로 날짜가 같은지는 보지 않는다
const handoffSchema = z
  .object({
    v: z.literal(1),
    entries: z.array(entrySchema).check(z.length(1)),
    segments: z.array(segmentSchema).check(z.maxLength(1)),
  })
  .check(
    z.refine((p) => p.entries.every(isLive) && p.segments.every((s) => isLive(s) && s.source === "daily_entry" && s.refId === p.entries[0]?.id)),
  );

/** # 뒤 글자를 읽는다. 망가졌거나 모양이 다르거나 너무 길면 null */
export function decodeHandoff(text: string): Handoff | null {
  if (text.length > HANDOFF_MAX_LENGTH) return null;
  try {
    const parsed = handoffSchema.safeParse(JSON.parse(decodeURIComponent(text)));
    return parsed.success ? (parsed.data as Handoff) : null;
  } catch {
    return null;
  }
}
