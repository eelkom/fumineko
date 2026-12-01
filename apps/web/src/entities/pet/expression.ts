import type { Mood } from "@fumineko/domain";
import type { Sky } from "./sky";

/**
 * 후미 표정 아홉 가지. 눈썹 없이 눈, 입, 볼 홍조만 바꾸고, 울거나 아파하는 표정은 없다.
 * 기본, 기분 다섯(힘들어~최고야), 답장 줄 때, 쉬는 날, 잘 때다.
 */
export const EXPRESSIONS = ["base", "hard", "meh", "okay", "good", "great", "reply", "rest", "sleep"] as const;
export type Expression = (typeof EXPRESSIONS)[number];

/** 기분 우표를 고른 순간의 얼굴 */
const MOOD_EXPRESSION = { 1: "hard", 2: "meh", 3: "okay", 4: "good", 5: "great" } as const satisfies Record<Mood, Expression>;

/** 표정을 정하는 지금의 때 */
export interface ExpressionMoment {
  /** 새 기록 폼에서 고른 기분(보내기 전) */
  picked: Mood | null;
  /** 보낸 기록의 쪽지를 건네는 순간 */
  delivering: boolean;
  /** 보낸 기록으로 큰 목표(버스, 고래)를 넘은 순간. 쪽지를 껐어도 온다 */
  bigMilestone: boolean;
  /** 오늘 보낸 기록이 힘들어 */
  hardDay: boolean;
  /** 오늘은 쉬기를 고른 날 */
  resting: boolean;
  /** 무대 하늘. 밤이면 잔다 */
  sky: Sky;
}

/**
 * 지금 때에 맞는 표정. 겹치면 큰 목표, 답장, 고른 기분, 잘 때, 쉬는 날, 기본 순이다.
 * 힘들어 날에는 웃는 얼굴(답장, 최고야, 기본의 w 입) 대신 그날 내내 차분한 힘들어 얼굴로 곁에 있고, 밤에는 잔다.
 */
export function expressionFor(m: ExpressionMoment): Expression {
  if (m.delivering || m.bigMilestone) {
    if (m.hardDay) return "hard";
    return m.bigMilestone ? "great" : "reply";
  }
  if (m.picked !== null) return MOOD_EXPRESSION[m.picked];
  if (m.sky === "night") return "sleep";
  if (m.resting) return "rest";
  return m.hardDay ? "hard" : "base";
}
