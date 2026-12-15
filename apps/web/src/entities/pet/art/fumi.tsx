import { MARK } from "../parts";
import styles from "../Pet.module.css";
import type { Expression } from "../expression";
import type { ReactNode } from "react";
import { HEAD_SHIFT, HEAD_SHIFT_BY, HeadAt, INK, paint, Shadow, turnAt, type Coat, type Point } from "./common";
import { FaceChange } from "./FaceChange";
import type { CharacterArt } from "./types";

/**
 * 후미. 흰 고양이가 다리 없이 바닥에 누워 우표 마디가 이어진 긴 허리를 뻗고, 꼬리는 엉덩이 뒤로 말린다.
 * 머리는 넓적한 찹쌀떡에 작은 세모 귀, 점 눈과 볼 홍조이고, 몸과 머리를 같은 굵기의 손 선으로 그린다(Figma 후미냥 최종 정리).
 */
const C: Coat = { base: "#FFFFFF", far: "#F1EDE8", leg: "#FFFFFF", dark: INK, light: "#FFFFFF" };
/** 그림을 얹는 자리. 배율을 먼저 곱하고 옮긴다 */
type Place = { readonly x: number; readonly y: number; readonly scale: number };
const toTransform = ({ x, y, scale }: Place) => `translate(${x} ${y}) scale(${scale})`;
/** 다리 없이 바닥에 누워 있어 땅이 몸 바닥이다 */
const G = 87;
const NECK = "M12 64 C16 58 26 54 38 53 C46 52.5 52 55 55 58 C51 66 43 72 33 73 C25 74 17 70 12 64 Z";
const CHEST = "M-1 57 L22 57 C37 57 47 65 47 75 C47 83 39 88 28 88 L-1 85 Z";
/** 큰 머리를 가슴 앞에 바닥까지 내려 얹는다 */
const AT: Place = { x: -19.4, y: 19.5, scale: 1.1 };
/**
 * 머리 그림 좌표: 머리 가운데가 (0, 0), 폭 66, 귀 끝 y -31, 턱 y 20.
 * 머리 자리(가운데 x 62, 턱 y 57.5, 폭 60)에 맞춰 줄여 얹는다
 */
const HEAD_AT: Place = { x: 62, y: 57.5 - 0.909 * 20, scale: 0.909 };
/** 머리 몸짓의 축. 킁킁은 머리 왼쪽 아래(HeadAt 좌표), 고개 돌리기는 목에 가까운 아래쪽(머리 그림 좌표) */
const SNIFF_PIVOT: Point = [19.5, 59.5];
const TURN_PIVOT: Point = [-14, 15];
/** 안쪽 좌표의 점을 바깥 자리(안쪽부터)로 차례로 옮긴다 */
const placed = (point: Point, ...places: Place[]): Point => places.reduce<Point>(([x, y], at) => [at.x + at.scale * x, at.y + at.scale * y], point);
/** 같은 축을 앞몸 좌표로 옮긴 것. 머리 자리에서 계산해 머리를 옮기면 축도 함께 간다 */
const WEAR_SNIFF_PIVOT = placed(SNIFF_PIVOT, AT);
const WEAR_TURN_PIVOT = placed(TURN_PIVOT, HEAD_AT, HEAD_SHIFT_BY, AT);
/** 머리 윤곽은 외곽선 층의 굵은 선으로 생기고, 몸 윤곽과 같은 굵기로 보인다 */
const HEAD_OL = 4.6;
const EARS = ["M-26 -8 L-22 -28 Q-20 -31 -17 -29 L-6 -20 Z", "M26 -8 L22 -28 Q20 -31 17 -29 L6 -20 Z"];
const SKULL = "M0 -22 C24 -22 33 -10 33 2 C33 16 20 20 0 20 C-20 20 -33 16 -33 2 C-33 -10 -24 -22 0 -22 Z";
const BLUSH = "#F6B5B0";
const SWEAT = "#CFE6F2";

/** 손 선 한 획 */
const Line = ({ d, w, fill = "none" }: { d: string; w: number; fill?: string }) => (
  <path d={d} fill={fill} stroke={INK} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
);
/** 점 눈 두 개. 뜬 눈은 어떤 표정에서도 이 크기보다 작지 않다. 깜빡인다 */
const Eyes = ({ y = 1 }: { y?: number }) => (
  <g className={styles.blink}>
    <circle cx={-13} cy={y} r={2} fill={INK} />
    <circle cx={13} cy={y} r={2} fill={INK} />
  </g>
);
const Blush = () => (
  <>
    <ellipse cx={-17} cy={7} rx={5} ry={2.6} fill={BLUSH} opacity={0.75} />
    <ellipse cx={17} cy={7} rx={5} ry={2.6} fill={BLUSH} opacity={0.75} />
  </>
);
/** 웃는 눈: 위로 굽은 두 선 */
const SmileEyes = () => <Line d="M-17 2 Q-13 -3 -9 2 M9 2 Q13 -3 17 2" w={2} />;
/** 고양이 입(w) */
const CatMouth = () => <Line d="M-3 6 q1.5 2 3 0 q1.5 2 3 0" w={1.6} />;

/** 표정마다의 얼굴(Figma 후미냥 최종 정리의 표정 9종) */
const FACES: Record<Expression, ReactNode> = {
  base: (
    <>
      <Eyes />
      <CatMouth />
      <Blush />
    </>
  ),
  // 힘들어: 웃지 않고 차분하게. 걱정하는 눈썹 선과 일자 입, 땀 한 방울
  hard: (
    <>
      <Eyes />
      <Line d="M-19 -6 L-8 -4 M8 -4 L19 -6" w={1.5} />
      <Line d="M-3 8 H3" w={1.7} />
      <Line d="M28 -16 C24 -8 26 -4 29 -4 C32 -4 33 -9 28 -16 Z" w={1.4} fill={SWEAT} />
    </>
  ),
  // 별로야: 처진 눈썹 선과 작게 내린 입
  meh: (
    <>
      <Eyes y={2} />
      <Line d="M-19 -4 L-9 -7 M9 -7 L19 -4" w={1.5} />
      <Line d="M-3 9 Q0 6 3 9" w={1.7} />
      <Blush />
    </>
  ),
  // 그럭저럭: 짧은 일자 입
  okay: (
    <>
      <Eyes />
      <Line d="M-3 7 H3" w={1.7} />
      <Blush />
    </>
  ),
  good: (
    <>
      <SmileEyes />
      <Line d="M-3 6 q1.5 2 3 0 q1.5 2 3 0" w={1.6} />
      <Blush />
    </>
  ),
  // 최고야: 웃는 눈과 웃는 입, 머리 둘레의 반짝임
  great: (
    <>
      <SmileEyes />
      <Line d="M-3 6 Q0 10 3 6" w={1.7} />
      <Blush />
      <Line d="M34 -14 l0 -8 M30 -18 l8 0 M-34 -8 l0 -6 M-37 -11 l6 0" w={1.6} />
    </>
  ),
  // 답장 줄 때: 벌린 입
  reply: (
    <>
      <Eyes />
      <Line d="M-3 5 Q0 11 3 5 Z" w={1.4} fill="#E9716E" />
      <Blush />
    </>
  ),
  // 쉬는 날: 반쯤 감은 눈과 한쪽이 올라간 입
  rest: (
    <>
      <Line d="M-18 0 H-8 M8 0 H18" w={2} />
      <g className={styles.blink}>
        <circle cx={-12} cy={2.2} r={2} fill={INK} />
        <circle cx={14} cy={2.2} r={2} fill={INK} />
      </g>
      <Line d="M-3 8 Q3 8 6 4" w={1.7} />
      <Blush />
    </>
  ),
  // 잘 때: 감은 눈과 z
  sleep: (
    <>
      <Line d="M-17 1 H-9 M9 1 H17" w={2} />
      <Line d="M-2 7 H2" w={1.6} />
      <Blush />
      <g data-part="z">
        <Line d="M26 -26 h7 l-7 8 h7 M38 -42 h10 l-10 12 h10" w={1.8} />
      </g>
    </>
  ),
};

/** 머리. 누운 몸에 붙으면 왼쪽 수염을 윤곽 안쪽(-30)에서 시작해 몸과 머리 경계에서 떠 보이지 않게 하고, 얼굴만 그릴 때(front)는 좌우 대칭(-34)이다 */
function Head({ ol, expression = "base", front = false }: { ol: boolean; expression?: Expression | undefined; front?: boolean }) {
  const left = front ? -34 : -30;
  return (
    <g transform={HEAD_SHIFT}>
      <g transform={toTransform(HEAD_AT)}>
        <g data-part="head" style={turnAt(TURN_PIVOT)}>
          {EARS.map((d) => (
            <path key={d} {...paint(ol, C.base)} strokeWidth={ol ? HEAD_OL : undefined} d={d} />
          ))}
          <path data-mark={MARK.head} {...paint(ol, C.base)} strokeWidth={ol ? HEAD_OL : undefined} d={SKULL} />
          {!ol && (
            <>
              <Line d={`M${left} 6 l-8 -1 M${left} 10 l-7 2 M34 6 l8 -1 M34 10 l7 2`} w={1.3} />
              <FaceChange expression={expression}>{FACES[expression]}</FaceChange>
            </>
          )}
        </g>
      </g>
    </g>
  );
}

/**
 * 머리에 쓴 것을 그리는 자리. 앞몸 좌표이고, 머리와 같은 묶음 구조라 같은 몸짓을 같은 축으로 받는다.
 * 쓴 것이 없어도 늘 그려 두어야 나중에 써도 머리와 박자가 맞는다
 */
function HeadWearLayer({ children }: { children?: ReactNode }) {
  return (
    <g className={styles.head} style={turnAt(WEAR_SNIFF_PIVOT)}>
      <g data-part="head" style={turnAt(WEAR_TURN_PIVOT)}>
        {children}
      </g>
    </g>
  );
}

export const fumi: CharacterArt = {
  coat: C,
  ground: G,
  lying: true,
  HeadWearLayer,
  waist: [57, 85],
  faceBox: "13 3 82 60",
  headCenter: [54, 41],
  Face: ({ expression } = {}) => (
    <>
      <Head ol front />
      <Head ol={false} expression={expression} front />
    </>
  ),
  Rear: ({ ol }) => (
    <g className={styles.rear}>
      {!ol && <Shadow cx={38} ground={G} />}
      <g className={styles.tail}>
        <path d="M20 70 C6 70 1 60 4 51 C6 45 12 45 13 50" fill="none" strokeLinecap="round" stroke={ol ? INK : C.base} strokeWidth={ol ? 11.4 : 7} />
      </g>
      <path {...paint(ol, C.base)} d="M61 57 L36 57 C20 57 12 64 12 73 C12 82 20 87 34 87 L61 85 Z" />
    </g>
  ),
  Front: ({ ol, expression }) => (
    <g className={styles.front}>
      {!ol && <Shadow cx={26} ground={G} />}
      <path {...paint(ol, C.base)} d={CHEST} />
      <path {...paint(ol, C.base)} d={NECK} />
      <HeadAt at={toTransform(AT)} pivot={SNIFF_PIVOT}>
        <Head ol={ol} expression={expression} />
      </HeadAt>
    </g>
  ),
};
