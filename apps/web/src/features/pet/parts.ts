/**
 * 캐릭터 SVG에서 프레임마다 직접 움직이는 요소의 이름(data-part). 그리는 쪽(Pet)과 움직이는 쪽(layout, PetPlay),
 * 테스트가 이 상수만 쓴다. 이름 하나를 바꿔도 셋이 함께 바뀌어 애니메이션이 조용히 멈추지 않는다.
 * 모양(보이기·숨기기)은 CSS 클래스가 맡고, 이 이름은 찾기에만 쓴다.
 */
export const PART = {
  link: "link",
  bridge: "bridge",
  seam: "seam",
  patterns: "patterns",
  pattern: "pattern",
  front: "front",
  bend: "bend",
  bendTop: "bend-top",
  hit: "hit",
} as const;
export type Part = (typeof PART)[keyof typeof PART];

/** querySelector용 선택자. k를 주면 그 번호의 요소만 */
export const partSelector = (part: Part, k?: number): string =>
  k === undefined ? `[data-part="${part}"]` : `[data-part="${part}"][data-k="${k}"]`;

/** 캐릭터를 알아보는 표시(data-mark). 테스트가 그림이 표시를 빠뜨리지 않았는지 이 이름으로 찾는다 */
export const MARK = {
  stripes: "stripes",
  collar: "collar",
  envelope: "envelope",
  seal: "seal",
  /** 머리 모양(소바는 머리와 주둥이). 머리만 따로 얹는 곳이 이 모양의 가운데를 맞춘다 */
  head: "head",
} as const;
