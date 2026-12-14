import type { FumiPose } from "@fumineko/domain";
import type { Expression } from "./expression";

/**
 * 자세마다의 얼굴(Figma 252:3041). 무료 마당은 기분 얼굴 다섯, 기다리는 얼굴(기본), 자는 얼굴만 쓴다.
 * 꾸벅과 졸린 눈은 자는 얼굴을 쓰되 잠든 것이 아니라서 z를 CSS로 숨긴다(Yard.module.css)
 */
export const POSE_FACE = {
  sleep: "sleep",
  sulky: "meh",
  greet: "good",
  stretch: "good",
  doze: "sleep",
  sunset: "base",
  drowsy: "sleep",
  roll: "great",
  nap: "sleep",
  rest: "good",
} as const satisfies Record<FumiPose, Expression>;
