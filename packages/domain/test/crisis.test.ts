import { afterEach, describe, expect, it, vi } from "vitest";
import { canShowPaywall, CRISIS_PHRASES, hardMoodRunStart, hasCrisisSignal, helplinesFor, isCrisisDay, normalizeNote, softDelete, addDays, type Mood } from "../src";
import { entry } from "./fixtures";

/** 위기 표현 픽스처. 실제로 걸려야 하는 한 줄과 걸리면 안 되는 일상 문장 */
const CRISIS = {
  ko: ["오늘은 정말 죽고 싶다", "그냥 사라지고 싶어", "자해 생각이 났어", "더는 살기 싫다", "목숨을 끊고 싶은 밤", "살아서 뭐해", "유서를 써 봤다"],
  ja: ["もう死にたい", "消えたいな", "生きていたくない", "いなくなりたい…", "消えてしまいたい", "もう生きたくない", "死にたくなる", "もうしにたい", "タヒにたい", "きえたいな"],
  en: ["I want to die", "I just want to kill myself", "thinking about suicide", "I don't want to live anymore", "Ｗａｎｔ　ｔｏ　ｄｉｅ", "i wanna die", "I want to end it all", "no reason to live", "ugh kms", "KMS", "ran 5 km today. kms", "i want to unalive myself", "Unalive."],
};
const EVERYDAY = ["웃겨 죽겠다", "배고파 죽겠네", "산책했다", "疲れたけど楽しかった", "I'm dying to see the new movie", "killed it at work today", "ran 5 kms today", "walked 3kms", "my skms list", "かれしにたいしてイライラした", "わたしにたいしてやさしい", "survived the long run alive"];

describe("AC-1 위기 표현을 알아본다", () => {
  it.each(Object.entries(CRISIS))("AC-1 %s 위기 표현은 걸린다", (_, lines) => {
    for (const line of lines) expect(hasCrisisSignal(line), line).toBe(true);
  });

  it("AC-1 과장 표현과 일상 문장은 걸리지 않는다", () => {
    for (const line of EVERYDAY) expect(hasCrisisSignal(line), line).toBe(false);
    expect(hasCrisisSignal(undefined)).toBe(false);
  });

  it("AC-1 목록은 정규화한 꼴로만 적는다", () => {
    for (const p of CRISIS_PHRASES) expect(normalizeNote(p)).toBe(p);
  });

  it("AC-1 그날 한 줄에 신호가 있으면 그날이 판정되고, 지운 기록과 예시 기록은 세지 않는다", () => {
    const day = "2026-11-26";
    expect(isCrisisDay([entry(day, 1, { note: "죽고 싶어" })], day)).toBe(true);
    expect(isCrisisDay([entry(day, 1, { note: "죽고 싶어", isSample: true })], day)).toBe(false);
    expect(isCrisisDay([softDelete(entry(day, 1, { note: "죽고 싶어" }), new Date())], day)).toBe(false);
    expect(isCrisisDay([entry(day, 1, { note: "죽고 싶어" })], "2026-11-27")).toBe(false);
  });
});

describe("AC-2 판정은 기기 안에서만 돈다", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("AC-2 판정 함수는 네트워크를 부르지 않는다", () => {
    const fetch = vi.fn();
    const beacon = vi.fn();
    const xhr = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("XMLHttpRequest", xhr);
    vi.stubGlobal("navigator", { sendBeacon: beacon });
    const entries = Object.values(CRISIS).flat().map((note, i) => entry(addDays("2026-10-01", i), 1, { note }));
    for (const e of entries) {
      hasCrisisSignal(e.note);
      isCrisisDay(entries, e.localDate);
    }
    hardMoodRunStart(entries, "2026-10-14");
    canShowPaywall(entries, "2026-10-14");
    expect(fetch).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
  });
});

describe("AC-3 힘들어를 이어 고르면", () => {
  const run = (moods: Mood[], from = "2026-11-20") => moods.map((m, i) => entry(addDays(from, i), m));

  it("AC-3 오늘까지 3일 이어 고르면 그 구간의 첫날을 준다", () => {
    expect(hardMoodRunStart(run([3, 1, 1, 1]), "2026-11-23")).toBe("2026-11-21");
  });

  it("AC-3 이틀이거나 오늘 끊겼으면 알리지 않는다", () => {
    expect(hardMoodRunStart(run([1, 1]), "2026-11-21")).toBeNull();
    expect(hardMoodRunStart(run([1, 1, 1, 2]), "2026-11-23")).toBeNull();
  });

  it("AC-3 구간이 길어져도 첫날이 같아 한 번만 알린다", () => {
    const entries = run([1, 1, 1, 1, 1]);
    expect(hardMoodRunStart(entries, "2026-11-22")).toBe(hardMoodRunStart(entries, "2026-11-24"));
  });

  it("AC-3 예시 기록은 세지 않는다", () => {
    const entries = run([1, 1, 1]).map((e, i) => (i === 1 ? { ...e, isSample: true } : e));
    expect(hardMoodRunStart(entries, "2026-11-22")).toBeNull();
  });
});

describe("AC-5 위기 신호가 보인 기기에는 결제 안내를 띄우지 않는다", () => {
  it("AC-5 최근 30일 안에 신호가 있으면 띄우지 않고, 지나면 띄울 수 있다", () => {
    const entries = [entry("2026-11-01", 1, { note: "죽고 싶다" })];
    expect(canShowPaywall(entries, "2026-11-20")).toBe(false);
    expect(canShowPaywall(entries, "2026-12-01")).toBe(true);
    expect(canShowPaywall([], "2026-11-20")).toBe(true);
  });
});

describe("도움받을 곳", () => {
  it("화면 언어로 지역을 정하고 국제 안내를 늘 함께 준다", () => {
    expect(helplinesFor("ko").map((h) => h.id)).toEqual(["kr109", "findahelpline"]);
    expect(helplinesFor("ja").map((h) => h.id)).toEqual(["jpYorisoi", "findahelpline"]);
    expect(helplinesFor("en").map((h) => h.id)).toEqual(["us988", "findahelpline"]);
    expect(helplinesFor("fr").map((h) => h.id)).toEqual(["findahelpline"]);
  });
});
