import { isActive, type Entry } from "@fumineko/domain";

/** 화면이 세는 기록: 지운 기록과 예시 기록을 뺀다 */
export const countedEntries = (entries: readonly Entry[]): Entry[] => entries.filter((e) => isActive(e) && !e.isSample);

/** 지운 기록을 뺀 기록을 id로 찾는다(마디가 가리키는 기록. 예시 마디도 제 기록을 찾는다) */
export const activeEntriesById = (entries: readonly Entry[]) => new Map(entries.filter(isActive).map((e) => [e.id, e]));
