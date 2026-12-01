/** 무대 스크롤 안의 가로 구간(스크롤 내용 좌표) */
export interface Span {
  left: number;
  right: number;
}

/**
 * 날짜로 갈 때 무대를 밀 자리. 그날 마디(target)를 무대 가운데로 데려오려 하되, 지켜야 할 것(keep: 머리와 말풍선)이
 * 무대 양쪽 가장자리에서 edge 안에 남는 데까지만 민다. 0보다 왼쪽으로는 가지 않는다
 */
export function focusScrollLeft({ target, keep, width, edge }: { target: Span; keep: readonly Span[]; width: number; edge: number }): number {
  const centered = (target.left + target.right) / 2 - width / 2;
  if (keep.length === 0) return Math.max(0, centered);
  const keepRight = Math.max(...keep.map((s) => s.right));
  const keepLeft = Math.min(...keep.map((s) => s.left));
  const noFurtherLeft = keepRight + edge - width;
  const noFurtherRight = keepLeft - edge;
  return Math.max(0, Math.min(Math.max(centered, noFurtherLeft), noFurtherRight));
}
