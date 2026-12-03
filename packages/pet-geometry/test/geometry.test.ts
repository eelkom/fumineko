import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  BODY_CY,
  bendFrame,
  cubicBezier,
  petWidth,
  FRAME,
  frontX,
  linkCenterX,
  linkLayout,
  linkX,
  linkWidths,
  MOVE_MS,
  moveEnvelope,
  selectionSpan,
  stillFrame,
  type LinkSource,
  type Move,
  pinchedJoints,
  waistJoints,
  waistPath,
  WAIST,
} from "../src";

const firstPoint = (d: string) => d.match(/^M([\d.-]+) ([\d.-]+)/)!.slice(1).map(Number);
const lastPoint = (d: string) => d.match(/L([\d.-]+) ([\d.-]+)$/)!.slice(1).map(Number);
const ys = (d: string) => [...d.matchAll(/[ML][\d.-]+ ([\d.-]+)/g)].map((m) => Number(m[1]));

describe("AC-7 마디 배치", () => {
  it("AC-7 다 자란 마디는 뒷몸 뒤로 40씩 놓이고 앞몸은 그 끝에 온다", () => {
    expect(linkLayout(3)).toEqual([
      { x: 60, w: 40 },
      { x: 100, w: 40 },
      { x: 140, w: 40 },
    ]);
    expect(frontX(120)).toBe(180);
    expect(petWidth(120, 2)).toBe(60 + 120 + 80 + 96);
  });

  it("AC-7 linkX는 다 자란 마디의 왼쪽 끝, linkCenterX는 가운데다", () => {
    expect(linkLayout(4).map(({ x }) => x)).toEqual([0, 1, 2, 3].map(linkX));
    expect(linkCenterX(2)).toBe(linkX(2) + FRAME.linkW / 2);
  });

  it("AC-7 자라는 중이면 앞에서부터 채우고 폭의 합은 몸길이다", () => {
    expect(linkWidths(3, 90)).toEqual([40, 40, 10]);
    expect(linkWidths(2, 100)).toEqual([40, 60]);
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 300 }), fc.double({ min: 0, max: 1.2, noNaN: true }), (n, r) => {
        const len = n * FRAME.linkW * r;
        const ws = linkWidths(n, len);
        return Math.abs(ws.reduce((a, b) => a + b, 0) - len) < 1e-6 && ws.slice(0, -1).every((w) => w >= 0 && w <= FRAME.linkW);
      }),
    );
  });

  it("AC-4 허리 이음매는 뒷몸과 첫 마디 사이부터 앞몸 앞까지 마디 수 + 1개다", () => {
    expect(waistJoints(3)).toEqual([60, 100, 140, 180]);
    expect(waistJoints(3, 90)).toEqual([60, 100, 140, 150]);
    expect(waistJoints(0)).toEqual([60]);
  });

  it("AC-4 허리는 엉덩이부터 가슴까지 한 윤곽이고 이음매마다 위아래가 약 3 잘록하다", () => {
    const d = waistPath(waistJoints(2), 57, 85);
    expect(d.match(/M/g)).toHaveLength(1);
    expect(d.endsWith("Z")).toBe(true);
    // 엉덩이 속 12, 가슴 속 5까지 들어간다
    expect(d.startsWith(`M${60 - WAIST.rearInset} 57`)).toBe(true);
    expect(d).toContain(`L${140 + WAIST.frontInset} 57 L${140 + WAIST.frontInset} 85`);
    const curves = [...d.matchAll(/C[\d.]+ ([\d.]+) [\d.]+ ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    // 이음매 셋이 위에서 셋, 아래에서 셋 잘록하다
    expect(curves).toEqual([...Array(3).fill([60, 60]), ...Array(3).fill([82, 82])]);
    expect(WAIST.pinch.depth).toBe(3);
  });

  it("AC-4 막 자라기 시작해 붙어 있는 이음매는 잘록함 하나로 그린다", () => {
    const d = waistPath(waistJoints(3, 81), 57, 85);
    expect(d.match(/C/g)).toHaveLength(2 * 3);
    // 좁은 이음매가 잇달아 있어도 마지막으로 그린 잘록함에서 폭만큼 떨어진 것만 그린다
    expect(waistPath([60, 66, 72, 100], 57, 85).match(/C/g)).toHaveLength(2 * 3);
    expect(pinchedJoints([60, 66, 72, 100])).toEqual([true, false, true, true]);
  });

  it("AC-7 고르면 이어진 선물 덩이 전체가 강조된다", () => {
    const s: LinkSource[] = ["gift", "gift", "daily_entry", "gift", "focus_timer"];
    expect(selectionSpan(s, 1)).toEqual({ from: 0, to: 1 });
    expect(selectionSpan(s, 0)).toEqual({ from: 0, to: 1 });
    expect(selectionSpan(s, 3)).toEqual({ from: 3, to: 3 });
    expect(selectionSpan(s, 2)).toEqual({ from: 2, to: 2 });
  });

  it("이징 곡선은 0에서 시작해 1에서 끝나고, 직선 곡선은 시간과 같다", () => {
    const linear = cubicBezier([0, 0, 1, 1]);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) expect(linear(t)).toBeCloseTo(t, 4);
    const settle = cubicBezier([0.34, 1.12, 0.64, 1]);
    expect(settle(0)).toBe(0);
    expect(settle(1)).toBe(1);
  });

  it("내려앉기 이징(0.34, 1.12, 0.64, 1)은 목표를 5% 넘게 넘지 않고 넘었다 돌아온다", () => {
    const settle = cubicBezier([0.34, 1.12, 0.64, 1]);
    const samples = Array.from({ length: 201 }, (_, i) => settle(i / 200));
    const peak = Math.max(...samples);
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThanOrEqual(1.05);
  });
});

describe("AC-7 놀이 동작 곡선", () => {
  const moves: Move[] = ["surf", "stretch", "roll"];

  it.each(moves)("AC-7 %s 동안 허리 두 끝은 평평한 자리에 붙어 있다", (move) => {
    fc.assert(
      fc.property(fc.integer({ min: 2, max: 200 }), fc.double({ min: 0, max: 1, noNaN: true }), (n, r) => {
        const ms = MOVE_MS[move];
        const t = ms * r;
        const f = bendFrame(move, n, t, ms, moveEnvelope(move, t, ms));
        const [x0, y0] = firstPoint(f.path);
        const [x1, y1] = lastPoint(f.path);
        return (
          Math.abs(y0! - BODY_CY) < 0.01 &&
          Math.abs(y1! - BODY_CY) < 0.01 &&
          Math.abs(x0! - (FRAME.rearW - 2)) < 0.06 &&
          Math.abs(x1! - (FRAME.rearW + n * FRAME.linkW + 2)) < 0.06
        );
      }),
      { numRuns: 60 },
    );
  });

  it("AC-7 시작과 끝에는 허리가 평평하다", () => {
    for (const move of moves) {
      const ms = MOVE_MS[move];
      expect(moveEnvelope(move, 0, ms)).toBe(0);
      expect(moveEnvelope(move, ms, ms)).toBe(0);
      const flat = bendFrame(move, 10, 0, ms, 0);
      expect(flat.links.every((p) => Math.abs(p.dx) < 1e-9 && Math.abs(p.dy) < 1e-9 && Math.abs(p.angle) < 1e-9)).toBe(true);
    }
  });

  it("AC-7 앞구르기 고리는 지름 2R만큼 솟고 먼 쪽 절반을 따로 그린다", () => {
    const n = 20;
    const f = bendFrame("roll", n, MOVE_MS.roll / 2, MOVE_MS.roll, 1);
    const R = Math.max(30, n * FRAME.linkW * 0.06);
    expect(Math.min(...ys(f.path))).toBeCloseTo(BODY_CY - 2 * R, 0);
    expect(f.topPath).not.toBe("");
    expect(f.topBeforeLink).not.toBeNull();
    expect(bendFrame("surf", n, 0, MOVE_MS.surf, 1).topPath).toBe("");
  });

  it("AC-7 같은 입력이면 같은 모양이다(웹·앱 기준값)", () => {
    const pose = stillFrame("roll", 6).links.map((p) => [p.dx, p.dy, p.angle].map((v) => Math.round(v * 100) / 100));
    expect(pose).toMatchSnapshot();
    expect(stillFrame("surf", 6).path).toMatchSnapshot();
  });
});
