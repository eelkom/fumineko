import { isActive, orderSegments, type Entry, type Segment } from "@nobinobi/domain";
import { linkColor } from "@/shared/colors";
import type { PetLink } from "./Pet";

/**
 * 저장된 기록·마디에서 캐릭터 무대가 그릴 값을 만든다. 오늘 화면과 마이페이지가 함께 쓴다.
 * 모두 순수 함수라 컴포넌트는 useMemo로 감싸 부른다.
 */

/** 지운 기록을 뺀 기록을 id로 찾는다 */
export const activeEntriesById = (entries: readonly Entry[]) => new Map(entries.filter(isActive).map((e) => [e.id, e]));

/** 허리에 놓일 마디. 기록 마디는 그날 기분 색, 집중 마디는 집중 색 천 조각을 단다 */
export function petLinks(segments: readonly Segment[], entries: readonly Entry[]): PetLink[] {
  const byId = activeEntriesById(entries);
  return orderSegments(segments).map((s) => {
    const entry = s.refId ? byId.get(s.refId) : undefined;
    // 선물 마디는 천 조각 없이 털 위에 리본만 단다
    const ground = s.source === "focus_timer" ? linkColor("focus") : entry ? linkColor(entry.mood) : undefined;
    return { id: s.id, source: s.source, patternId: s.patternId, rarity: s.rarity, ...(ground ? { ground } : {}) };
  });
}

/** 목도리는 가장 최근 기록의 기분 색. 기록이 없으면 선물 색 */
export function scarfColor(segments: readonly Segment[], entries: readonly Entry[]): string {
  const byId = activeEntriesById(entries);
  const last = orderSegments(segments)
    .reverse()
    .find((s) => s.source === "daily_entry" && s.refId && byId.has(s.refId));
  const entry = last?.refId ? byId.get(last.refId) : undefined;
  return linkColor(entry ? entry.mood : "gift");
}
