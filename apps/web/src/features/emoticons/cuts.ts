import type { Expression } from "@/entities/pet/expression";

/** 컷에 후미와 함께 놓는 친구나 소품 */
export type CutProp = "envelope" | "heart" | "heartLow" | "pote" | "soba" | "yuzu" | "postbox" | "stamp";

/**
 * 후미 자리. full은 컷 가운데를 채우고, small은 친구에게 왼쪽을 내주며 조금 작고, right는 우체통에게 왼쪽을 내준다.
 * 어느 자리든 몸 아래 끝이 컷 위에서 326에 닿는다
 */
export type FumiPlace = "full" | "small" | "right";

export interface EmoticonCut {
  /** 번역 키(yard.emoticons.cuts.<key>)이자 파일 이름의 뜻 */
  key: string;
  expression: Expression;
  place: FumiPlace;
  prop?: CutProp;
}

/**
 * 이모티콘 20컷(Figma 252:20344). 순서가 화면 격자와 파일 번호다.
 * Figma에만 있는 얼굴(눈 감은 웃음, 반짝 웃음, 기지개, 뒹굴기)은 지금 있는 표정 아홉 가운데 가까운 것으로 그린다
 */
export const EMOTICON_CUTS: readonly EmoticonCut[] = [
  { key: "hello", expression: "base", place: "full" },
  { key: "good", expression: "good", place: "full" },
  { key: "great", expression: "great", place: "full" },
  { key: "okay", expression: "okay", place: "full" },
  { key: "meh", expression: "meh", place: "full" },
  { key: "hard", expression: "hard", place: "full" },
  { key: "letter", expression: "reply", place: "full", prop: "envelope" },
  { key: "dayOff", expression: "rest", place: "full" },
  { key: "goodNight", expression: "sleep", place: "full" },
  { key: "thanks", expression: "good", place: "full" },
  { key: "love", expression: "great", place: "full", prop: "heart" },
  { key: "cheerUp", expression: "good", place: "full" },
  { key: "rooting", expression: "great", place: "full" },
  { key: "hmm", expression: "okay", place: "full" },
  { key: "play", expression: "good", place: "small", prop: "pote" },
  { key: "napTogether", expression: "sleep", place: "full", prop: "soba" },
  { key: "congrats", expression: "great", place: "small", prop: "yuzu" },
  { key: "sent", expression: "base", place: "right", prop: "postbox" },
  { key: "bestDay", expression: "great", place: "full", prop: "stamp" },
  { key: "pat", expression: "good", place: "full", prop: "heartLow" },
];

/** 저장하는 파일 이름. 컷 번호를 두 자리로 붙인다 */
export const emoticonFileName = (index: number) => `fumineko-emoticon-${String(index + 1).padStart(2, "0")}.png`;
