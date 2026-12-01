import { MARK } from "../parts";
import styles from "../Pet.module.css";
import { BIG, Blush, EAR_IN, FACE, GOLD, HEAD_SHIFT, HeadAt, INK, Mouth, outlined, paint, paw, Shadow, Whiskers, type Coat } from "./common";
import type { CharacterArt } from "./types";

/**
 * 유즈. 프로토타입 귀 큰 고양이 얼굴(크게 솟은 귀, 초록 아몬드 눈)에 넷 중 가장 길고 가는 다리,
 * 뒤로 뻗은 채찍 꼬리. 소품은 꼬리 끝 리본과 방울이다. 눈은 세로 동공을 넓혀 날카로움을 덜었다.
 */
export const YUZU_COAT: Coat = { base: "#A47B63", far: "#8E6A55", leg: "#A47B63", dark: "#6E4E3D", light: "#C9A58F" };
const C = YUZU_COAT;
const G = 106;
const AT = `translate(-1 2) ${BIG}`;
const RIBBON = "#5BA7A0";

function AlmondEye({ cx }: { cx: number }) {
  return (
    <>
      <path fill="#A9CF82" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" d={`M${cx - 5.5} 33 Q${cx} 26.5 ${cx + 5.5} 33 Q${cx} 38 ${cx - 5.5} 33 Z`} />
      <ellipse fill={INK} cx={cx} cy="32.7" rx="2.4" ry="3" />
      <circle fill="#fff" cx={cx + 1} cy="31.2" r=".8" />
    </>
  );
}

function Head({ ol }: { ol: boolean }) {
  return (
    <g transform={HEAD_SHIFT}>
      <g transform="translate(3 0)">
        <path {...outlined(ol, C.base)} d="M45 28 C39 18 37 6 38.5 -4 Q39.5 -6 41.5 -4.5 C49 1 56 8 61 16 Z" />
        <path {...outlined(ol, C.base)} d="M79 28 C85 18 87 6 85.5 -4 Q84.5 -6 82.5 -4.5 C75 1 68 8 63 16 Z" />
        {!ol && (
          <>
            <path fill={EAR_IN} d="M47 23 C43 16 41.5 8 42 1 C48 5.5 53 10 57 15.5 Z" />
            <path fill={EAR_IN} d="M77 23 C81 16 82.5 8 82 1 C76 5.5 71 10 67 15.5 Z" />
          </>
        )}
      </g>
      <path data-mark={MARK.head} {...paint(ol, C.base)} d="M41 33 C41 20 51 15 62 15 C73 15 83 20 83 33 C83 46 73 56 62 56 C51 56 41 46 41 33 Z" />
      {!ol && (
        <g transform={FACE}>
          <Blush a={48} b={76} y={43.5} />
          <Mouth y={45.5} />
          <ellipse fill={INK} cx="62" cy="42" rx="2.8" ry="2.1" />
          <g className={styles.eye}>
            <AlmondEye cx={53} />
            <AlmondEye cx={71} />
          </g>
          <Whiskers y={43} />
        </g>
      )}
    </g>
  );
}

function Bell() {
  return (
    <g transform="translate(-15 50) scale(1.45)">
      <BellShape />
    </g>
  );
}

/** 리본 방울. 리본 매듭이 (0, 0)이다 */
export function BellShape() {
  return (
    <>
      <path fill={RIBBON} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" d="M0 0 L-6.5 -4 L-6 4 Z M0 0 L6.5 -4.5 L6.3 3.6 Z" />
      <circle cx="0" cy="5.6" r="3.6" fill={GOLD} stroke={INK} strokeWidth="1.3" />
      <path d="M-2.4 5.2 h4.8 M0 5.2 v3" stroke={INK} strokeWidth="1" strokeLinecap="round" />
      <circle cx="-1.1" cy="4" r=".7" fill="#fff" opacity=".8" />
      <circle cx="0" cy="0" r="1.6" fill={RIBBON} stroke={INK} strokeWidth="1.1" />
    </>
  );
}

export const yuzu: CharacterArt = {
  coat: C,
  ground: G,
  waist: [58, 84],
  faceBox: "22 -9 70 70",
  headCenter: [54, 37.5],
  Face: () => (
    <>
      <Head ol />
      <Head ol={false} />
    </>
  ),
  Rear: ({ ol }) => (
    <g className={styles.rear}>
      {!ol && <Shadow cx={38} ground={G} />}
      <g className={styles.tail}>
        <path d="M20 65 C9 68 -2 69 -10 65 C-15 62 -17 57 -15 52" fill="none" strokeLinecap="round" stroke={ol ? INK : C.base} strokeWidth={ol ? 9.4 : 4.8} />
        {!ol && <Bell />}
      </g>
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, C.far)} d={paw(41, 79, 9.5, G)} />
      <path {...paint(ol, C.base)} d="M61 58 L34 58 C22 58 16 64 16 71 C16 79 22 84 34 84 L61 84 Z" />
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, C.leg)} d={paw(24, 82, 10, G)} />
    </g>
  ),
  Front: ({ ol }) => (
    <g className={styles.front}>
      {!ol && <Shadow cx={26} ground={G} />}
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, C.far)} d={paw(11, 80, 9.5, G)} />
      <path {...paint(ol, C.base)} d="M-1 58 L22 58 C34 58 42 64 44 72 C46 80 40 86 30 86 L-1 84 Z" />
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, C.leg)} d={paw(28, 84, 10, G)} />
      <path {...paint(ol, C.base)} d="M14 64 C18 54 28 47 40 46 C48 45.5 54 48 57 52 C52 62 44 70 34 72 C26 73.5 18 70 14 64 Z" />
      <HeadAt at={AT}>
        <Head ol={ol} />
      </HeadAt>
    </g>
  ),
};
