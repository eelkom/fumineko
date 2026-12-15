import type { ReactNode } from "react";
import type { Expression } from "../expression";
import type { Coat } from "./common";

export interface ArtProps {
  /** 외곽선 층이면 true */
  ol: boolean;
  /** 가장 최근 기록의 기분 색. 후미의 봉인과 소바의 목도리가 받는다 */
  moodColor: string;
  /** 이 그림 안에서만 쓰는 clipPath id. 한 화면에 캐릭터가 여럿이어도 겹치지 않게 그리는 쪽이 준다 */
  clipId: string;
  /** 앞몸 얼굴의 표정. 후미만 바꿔 그리고 친구 캐릭터는 기본 얼굴이다 */
  expression?: Expression | undefined;
}

/**
 * 캐릭터 한 마리의 그림. 좌표계는 `@fumineko/pet-geometry`의 FRAME과 같아 마디 배치를 그대로 쓴다.
 * 다리 길이가 캐릭터마다 달라 땅 높이(ground)가 다르고, 그리는 쪽이 FRAME.feetY에 맞춰 세운다.
 */
export interface CharacterArt {
  coat: Coat;
  ground: number;
  /** 허리 띠의 위아래 y. 엉덩이와 가슴 윤곽에 맞춰 이음에 턱이 없게 한다 */
  waist: readonly [top: number, bottom: number];
  /** 뒷몸(꼬리, 뒷다리, 엉덩이) */
  Rear(props: ArtProps): ReactNode;
  /** 앞몸(가슴, 앞다리, 머리, 소품) */
  Front(props: ArtProps): ReactNode;
  /** 고르기 칸에 쓰는 얼굴. 두 층을 함께 그린다. 표정은 후미만 바꿔 그린다 */
  Face(props?: { expression?: Expression | undefined }): ReactNode;
  /** Face를 담는 viewBox */
  faceBox: string;
  /** Face 좌표에서 머리 원의 가운데(x, y). 소바는 주둥이까지 합친 머리 가운데. 머리만 따로 목 위에 얹는 곳(월간 담장)이 이 점을 목 위 자리에 맞춘다 */
  headCenter: readonly [number, number];
  /**
   * 머리만 따로 얹는 곳(월간 담장)에서 머리와 함께 그리는 목 장식. Face와 같은 좌표다.
   * 후미의 목줄과 봉투는 담장이 따로 그리고, 목에 아무것도 없는 캐릭터는 두지 않는다
   */
  Neckwear?: { behindHead: boolean; draw(moodColor: string): ReactNode };
  /**
   * 다리 없이 바닥에 누운 몸이면 true(후미). 다리와 목이 없어 담장 달력에서는 큰 머리를 선 위에 바로 얹고 다리 없이 꼬리만 내리며,
   * 마디 우표는 흰 몸 위에 작은 스티커처럼 붙는다
   */
  lying?: boolean;
  /** 머리에 쓴 것을 머리와 함께 움직이게 그리는 자리. 짧은 후미만 옷을 입는다 */
  HeadWearLayer?(props: { children?: ReactNode }): ReactNode;
}
