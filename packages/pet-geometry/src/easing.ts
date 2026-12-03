/**
 * CSS cubic-bezier와 같은 이징 곡선. 진행률(0~1, 시간)을 받아 움직인 정도를 돌려준다.
 * 허리가 자라는 것처럼 CSS 전환으로 그릴 수 없는 모션이 모션 토큰(motion.easing)과 같은 곡선을 쓰게 한다.
 */
export function cubicBezier([x1, y1, x2, y2]: readonly [number, number, number, number] | readonly number[]): (t: number) => number {
  const ax = 3 * (x1 ?? 0);
  const bx = 3 * ((x2 ?? 1) - (x1 ?? 0)) - ax;
  const cx = 1 - ax - bx;
  const ay = 3 * (y1 ?? 0);
  const by = 3 * ((y2 ?? 1) - (y1 ?? 0)) - ay;
  const cy = 1 - ay - by;
  const x = (u: number) => ((cx * u + bx) * u + ax) * u;
  const y = (u: number) => ((cy * u + by) * u + ay) * u;
  const dx = (u: number) => (3 * cx * u + 2 * bx) * u + ax;
  // 시간 t에 닿는 곡선 매개변수 u를 뉴턴법으로 찾고, 기울기가 너무 작으면 이분법으로 찾는다
  const solve = (t: number) => {
    let u = t;
    for (let i = 0; i < 8; i++) {
      const err = x(u) - t;
      if (Math.abs(err) < 1e-6) return u;
      const d = dx(u);
      if (Math.abs(d) < 1e-6) break;
      u -= err / d;
    }
    let lo = 0;
    let hi = 1;
    u = t;
    while (hi - lo > 1e-6) {
      if (x(u) < t) lo = u;
      else hi = u;
      u = (lo + hi) / 2;
    }
    return u;
  };
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : y(solve(t)));
}
