import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  BODY_CY,
  bendFrame,
  petWidth,
  FRAME,
  frontX,
  linkCenterX,
  linkLayout,
  linkX,
  linkWidths,
  MOVE_MS,
  moveEnvelope,
  seamIndices,
  selectionSpan,
  springStep,
  stillFrame,
  type LinkSource,
  type Move,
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

  it("AC-7 선물 마디끼리는 이음선이 없고, 고르면 선물 덩이 전체가 강조된다", () => {
    const s: LinkSource[] = ["gift", "gift", "daily_entry", "gift", "focus_timer"];
    expect(seamIndices(s)).toEqual([2, 3, 4]);
    expect(selectionSpan(s, 1)).toEqual({ from: 0, to: 1 });
    expect(selectionSpan(s, 0)).toEqual({ from: 0, to: 1 });
    expect(selectionSpan(s, 3)).toEqual({ from: 3, to: 3 });
    expect(selectionSpan(s, 2)).toEqual({ from: 2, to: 2 });
  });

  it("AC-7 스프링은 목표 길이에 멈춘다", () => {
    let s = { pos: 80, vel: 0, done: false };
    let frames = 0;
    while (!s.done && frames < 600) {
      s = springStep(s, 120, 1 / 60);
      frames++;
    }
    expect(s).toEqual({ pos: 120, vel: 0, done: true });
    expect(frames).toBeLessThan(120);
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
