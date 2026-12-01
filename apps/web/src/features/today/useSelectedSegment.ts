import { useState } from "react";
import type { GrowthEvent } from "./growthEvent";

type Source = "growth" | "focus" | null;
interface Seqs {
  growthSeq: number;
  focusSeq: number;
}

/**
 * 무대에서 고른 마디. 우선순위는 "가장 최근에 일어난 일"이다:
 * 사용자가 직접 고른 마디(내려놓기 포함) → 그 뒤 날짜로 가라는 요청 → 그 뒤 새로 자란 마디.
 * 사건 번호(growthSeq, focusSeq)로 무엇이 최근인지 가른다.
 */
export function useSelectedSegment(growth: GrowthEvent | null, focusSeq: number, focusId: string | null) {
  const growthSeq = growth?.seq ?? 0;
  const source = useLatestSource(growthSeq, focusSeq);
  const [picked, setPicked] = useState<({ id: string | null } & Seqs) | null>(null);

  const pickedIsCurrent = picked !== null && picked.growthSeq === growthSeq && picked.focusSeq === focusSeq;
  let selectedId: string | null;
  if (pickedIsCurrent) selectedId = picked.id;
  else if (source === "focus") selectedId = focusId;
  else selectedId = growth?.segment.id ?? null;

  const pick = (id: string) => setPicked({ id, growthSeq, focusSeq });
  /** 고른 마디를 내려놓는다. 다음 자람이나 날짜 요청이 오면 다시 그것이 이긴다 */
  const clear = () => setPicked({ id: null, growthSeq, focusSeq });
  return { selectedId, pick, clear };
}

/** 두 사건 번호 중 마지막으로 바뀐 쪽. 렌더 중에 이전 번호와 비교해 맞춘다(React 권장: props가 바뀔 때 state 맞추기) */
function useLatestSource(growthSeq: number, focusSeq: number): Source {
  // 처음부터 날짜 요청이 있으면(다른 화면에서 그날로 가라고 왔으면) 그것이 가장 최근 일이다
  const [seen, setSeen] = useState<Seqs & { source: Source }>({ growthSeq, focusSeq, source: focusSeq > 0 ? "focus" : null });
  const focusChanged = seen.focusSeq !== focusSeq;
  const growthChanged = seen.growthSeq !== growthSeq;
  if (focusChanged || growthChanged) {
    const source: Source = focusChanged ? "focus" : "growth";
    setSeen({ growthSeq, focusSeq, source });
    return source;
  }
  return seen.source;
}
