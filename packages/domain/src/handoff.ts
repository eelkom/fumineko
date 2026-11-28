import type { LocalDate } from "./localDate";
import { isActive } from "./records";
import type { Entry, Segment } from "./schema";

/**
 * 앱 안 브라우저에서 바깥 브라우저로 들고 가는 오늘 봉투. 오늘 보낸 봉투 하나와 그 봉투의 마디만 담는다.
 * 지난 기록, 선물 마디, 예시, 프로필(캐릭터 이름)은 담지 않는다. 읽기(zod 검증)는 handoffDecode.ts에 따로 두어 화면 첫 진입에 싣지 않는다.
 */
export type Handoff = { v: 1; entries: Entry[]; segments: Segment[] };

type Records = { entries: readonly Entry[]; segments: readonly Segment[] };

/** 오늘 들고 갈 봉투. 오늘 보낸 봉투가 없으면 null */
export function handoffFor({ entries, segments }: Records, today: LocalDate): Handoff | null {
  const entry = entries.find((e) => isActive(e) && !e.isSample && e.localDate === today);
  if (!entry) return null;
  const mine = segments.filter((s) => isActive(s) && !s.isSample && s.source === "daily_entry" && s.refId === entry.id).slice(0, 1);
  return { v: 1, entries: [entry], segments: mine };
}

/** 주소의 # 뒤에 그대로 쓰는 글자. #, ?, & 같은 주소 기호는 남지 않는다 */
export const encodeHandoff = (handoff: Handoff): string => encodeURIComponent(JSON.stringify(handoff));

/**
 * 받은 봉투 가운데 이 브라우저에 새로 쓸 것. 같은 id가 이미 있으면(지운 것도) 쓰지 않아 두 번 들어오지 않고 되살아나지 않는다.
 * 그날 지우지 않은 다른 봉투가 있거나 이 기기의 오늘보다 뒤 날짜면 하루 한 봉투를 지키려고 봉투도 마디도 쓰지 않는다.
 */
export function mergeHandoff(local: Records, handoff: Handoff, today: LocalDate): { entries: Entry[]; segments: Segment[] } {
  const none = { entries: [], segments: [] };
  const entry = handoff.entries[0];
  if (!entry || entry.localDate > today) return none;
  if (local.entries.some((e) => e.id === entry.id)) return none;
  if (local.entries.some((e) => isActive(e) && e.localDate === entry.localDate)) return none;
  const known = new Set(local.segments.map((s) => s.id));
  return { entries: [entry], segments: handoff.segments.filter((s) => !known.has(s.id)) };
}
