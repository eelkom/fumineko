/**
 * 캐릭터 한 마리의 좌표계. 단위는 SVG 사용자 단위이고 화면 크기는 그리는 쪽이 정한다.
 * 왼쪽부터 뒷몸(꼬리·뒷다리), 마디들, 앞몸(가슴·앞다리·머리) 순서로 놓인다.
 */
export const FRAME = {
  rearW: 60,
  frontW: 96,
  height: 130,
  bodyY: 58,
  bodyH: 26,
  /** 마디 하나의 폭 */
  linkW: 40,
  /** 이웃 마디와 겹치는 폭. 둥근 모서리가 만나 마디 사이에 작은 홈이 생긴다 */
  linkOverlap: 2,
  linkRadius: 8,
  /** 앞다리 발바닥의 y. 무대 바닥 줄에 세울 때 쓴다 */
  feetY: 108,
  /** 마디를 누르는 영역의 위쪽 y. 머리 높이까지 넓혀 누르기 쉽게 한다 */
  hitTop: 40,
} as const;

export const BODY_CY = FRAME.bodyY + FRAME.bodyH / 2;
