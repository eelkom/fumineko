import { createSegment } from "@fumineko/domain";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { GrowthEvent } from "./growthEvent";
import { useSelectedSegment } from "./useSelectedSegment";

const seg = createSegment({ now: () => new Date(2026, 10, 24, 21), uuid: () => "00000000-0000-4000-8000-0000000000aa" }, { source: "daily_entry", mood: 3 });
const grew = (seq: number): GrowthEvent => ({ seq, segment: seg, grewCm: 5, lengthCm: 15, crossed: [] });

describe("무대에서 고른 마디", () => {
  it("가장 최근에 일어난 일이 이긴다: 자람 → 사용자 선택 → 날짜 요청 → 다시 자람", () => {
    const { result, rerender } = renderHook(({ growth, focusSeq, focusId }) => useSelectedSegment(growth, focusSeq, focusId), {
      initialProps: { growth: null as GrowthEvent | null, focusSeq: 0, focusId: null as string | null },
    });
    expect(result.current.selectedId).toBeNull();

    rerender({ growth: grew(1), focusSeq: 0, focusId: null });
    expect(result.current.selectedId).toBe(seg.id);

    act(() => result.current.pick("picked-by-user"));
    expect(result.current.selectedId).toBe("picked-by-user");

    rerender({ growth: grew(1), focusSeq: 1, focusId: "day-link" });
    expect(result.current.selectedId).toBe("day-link");

    rerender({ growth: grew(2), focusSeq: 1, focusId: "day-link" });
    expect(result.current.selectedId).toBe(seg.id);
  });

  it("처음부터 날짜 요청이 있으면(다른 화면에서 왔으면) 그날 마디를 고른다", () => {
    const { result } = renderHook(() => useSelectedSegment(null, 1, "seg-date"));
    expect(result.current.selectedId).toBe("seg-date");
  });

  it("내려놓으면 고른 마디가 없고, 그 뒤 날짜 요청이 오면 다시 그날 마디를 고른다", () => {
    const { result, rerender } = renderHook(({ focusSeq, focusId }) => useSelectedSegment(null, focusSeq, focusId), {
      initialProps: { focusSeq: 1, focusId: "day-link" as string | null },
    });
    expect(result.current.selectedId).toBe("day-link");
    act(() => result.current.clear());
    expect(result.current.selectedId).toBeNull();
    rerender({ focusSeq: 2, focusId: "day-link" });
    expect(result.current.selectedId).toBe("day-link");
  });
});
