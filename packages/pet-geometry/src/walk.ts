/**
 * 마이페이지에서 제자리 걷기. 다리 두 쌍이 반 박자 엇갈려 앞뒤로 흔들리고, 몸이 살짝 오르내리며, 바닥 줄이 뒤로 흐른다.
 * 그리는 쪽(웹 CSS, 앱 애니메이션)은 이 값만 쓴다.
 */
export const WALK = {
  stepMs: 1200,
  legDeg: 14,
  bobMs: 600,
  bobPx: 2,
  floorShift: 72,
  floorMs: [2400, 4800],
} as const;

/** 마디가 늘 때 두 걸음 걷는다 */
export const STRUT = { stepMs: 700, legDeg: 16, steps: 2 } as const;
