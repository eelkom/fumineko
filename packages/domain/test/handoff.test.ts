import { describe, expect, it } from "vitest";
import { decodeHandoff, encodeHandoff, handoffFor, HANDOFF_MAX_LENGTH, mergeHandoff, NOTE_MAX, softDelete, type Entry, type Segment } from "../src";
import { entry, segment } from "./fixtures";

const today = "2026-11-28";
const withSegment = (e: Entry, extra: Partial<Segment> = {}) => segment(e.localDate, { refId: e.id, ...extra });
const gift = () => segment(today, { source: "gift", patternId: "ribbon" });

describe("이어받기 링크에 담는 기록", () => {
  it("AC-4 오늘 기록과 그 기록 마디만 담고 예시, 선물, 지난 기록은 담지 않는다", () => {
    const mine = entry(today, 4, { note: "오늘은 비" });
    const mySeg = withSegment(mine);
    const old = entry("2026-11-27");
    const records = {
      entries: [old, mine, entry(today, 2, { isSample: true })],
      segments: [gift(), withSegment(old), mySeg],
    };
    expect(handoffFor(records, today)).toEqual({ v: 1, entries: [mine], segments: [mySeg] });
  });

  it("AC-4 오늘 기록을 가리켜도 지운 마디, 예시 마디, 기록이 아닌 마디는 담지 않고 기록 마디는 하나만 담는다", () => {
    const mine = entry(today, 4);
    const mySeg = withSegment(mine);
    const others = [
      softDelete(withSegment(mine), new Date()),
      withSegment(mine, { isSample: true }),
      withSegment(mine, { source: "focus_timer" }),
    ];
    expect(handoffFor({ entries: [mine], segments: [...others, mySeg, withSegment(mine)] }, today)?.segments).toEqual([mySeg]);
  });

  it("AC-4 오늘 기록이 없거나 지웠으면 담을 것이 없다", () => {
    expect(handoffFor({ entries: [], segments: [] }, today)).toBeNull();
    const gone = softDelete(entry(today), new Date());
    expect(handoffFor({ entries: [gone], segments: [withSegment(gone)] }, today)).toBeNull();
  });

  it("AC-4 담은 글자는 주소 조각에 그대로 쓸 수 있고 되읽으면 같다", () => {
    const mine = entry(today, 1, { note: "가".repeat(NOTE_MAX - 3) + "#&?" });
    const payload = handoffFor({ entries: [mine], segments: [withSegment(mine)] }, today)!;
    const text = encodeHandoff(payload);
    expect(text).not.toMatch(/[#?&\s]/);
    expect(text.length).toBeLessThanOrEqual(HANDOFF_MAX_LENGTH);
    expect(decodeHandoff(text)).toEqual(payload);
  });

  it("AC-4 망가지거나 모양이 다른 글자는 읽지 않는다", () => {
    expect(decodeHandoff("%E0%A4%A")).toBeNull();
    expect(decodeHandoff(encodeURIComponent('{"v":2,"entries":[],"segments":[]}'))).toBeNull();
    expect(decodeHandoff(encodeURIComponent("not json"))).toBeNull();
    expect(decodeHandoff("x".repeat(HANDOFF_MAX_LENGTH + 1))).toBeNull();
    // 기록 마디가 아닌 마디, 담은 기록과 이어지지 않은 마디, 기록 둘은 받지 않는다
    const mine = entry(today);
    const bad = [
      { v: 1, entries: [mine], segments: [withSegment(mine, { source: "gift" })] },
      { v: 1, entries: [mine], segments: [segment(today)] },
      { v: 1, entries: [mine, entry(today)], segments: [] },
      { v: 1, entries: [softDelete(mine, new Date())], segments: [] },
      { v: 1, entries: [{ ...mine, isSample: true }], segments: [] },
      { v: 1, entries: [mine], segments: [withSegment(mine, { isSample: true })] },
    ];
    for (const payload of bad) expect(decodeHandoff(encodeURIComponent(JSON.stringify(payload)))).toBeNull();
  });

  it("AC-5 자정을 넘기며 남겨 마디 날짜가 하루 뒤여도 읽는다", () => {
    const late = entry("2026-11-27");
    const payload = { v: 1, entries: [late], segments: [segment(today, { refId: late.id })] };
    expect(decodeHandoff(encodeURIComponent(JSON.stringify(payload)))).toEqual(payload);
  });
});

describe("이어받기 링크로 받은 기록 합치기", () => {
  const mine = entry(today, 4, { note: "오늘은 비" });
  const mySeg = withSegment(mine);
  const payload = { v: 1 as const, entries: [mine], segments: [mySeg] };

  it("AC-5 처음 받으면 기록과 마디가 그대로 들어온다", () => {
    expect(mergeHandoff({ entries: [], segments: [gift()] }, payload, today)).toEqual({ entries: [mine], segments: [mySeg] });
  });

  it("AC-5 같은 링크를 다시 열면 아무것도 더하지 않는다", () => {
    expect(mergeHandoff({ entries: [mine], segments: [mySeg] }, payload, today)).toEqual({ entries: [], segments: [] });
  });

  it("AC-5 그날 이미 다른 기록이 있으면 받은 기록과 마디를 넣지 않는다(하루 한 기록)", () => {
    const here = entry(today, 2);
    expect(mergeHandoff({ entries: [here], segments: [withSegment(here)] }, payload, today)).toEqual({ entries: [], segments: [] });
  });

  it("AC-5 이 브라우저에서 지운 그날 기록은 받은 기록을 막지 않는다", () => {
    const gone = softDelete(entry(today, 2), new Date());
    expect(mergeHandoff({ entries: [gone], segments: [] }, payload, today)).toEqual({ entries: [mine], segments: [mySeg] });
  });

  it("AC-5 이 브라우저에서 지운 같은 기록은 되살리지 않는다", () => {
    const gone = softDelete(mine, new Date());
    expect(mergeHandoff({ entries: [gone], segments: [mySeg] }, payload, today)).toEqual({ entries: [], segments: [] });
  });

  it("AC-5 며칠 뒤 열어도 그날 기록으로 들어오고, 이 기기의 오늘보다 뒤 날짜는 받지 않는다", () => {
    expect(mergeHandoff({ entries: [], segments: [] }, payload, "2026-12-01").entries).toEqual([mine]);
    expect(mergeHandoff({ entries: [], segments: [] }, payload, "2026-11-27")).toEqual({ entries: [], segments: [] });
  });
});
