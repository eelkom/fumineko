import { MARK } from "../parts";
import styles from "../Pet.module.css";
import { BIG, Blush, DotEyes, EAR_IN, FACE, HEAD_SHIFT, HeadAt, INK, Mouth, outlined, paint, paw, Shadow, type Coat } from "./common";
import type { CharacterArt } from "./types";

/**
 * 포테. 크게 선 귀와 이마에서 코로 내려오는 흰 줄을 가진 개 얼굴에 굵고 짧은 다리,
 * 둥근 엉덩이와 흰 엉덩이털, 작은 꼬리 뭉치. 소품은 파란 반다나다.
 */
const C: Coat = { base: "#E7A15E", far: "#E3D4C2", leg: "#FFF8EE", dark: "#B9733A", light: "#FFF8EE" };
const G = 99;
const AT = `translate(-3 7) ${BIG}`;
const BANDANA = "#4A7FC1";
const NECK = "M12 64 C16 58 26 54 38 53 C46 52.5 52 55 55 58 C51 66 43 72 33 73 C25 74 17 70 12 64 Z";
const DOTS = [
  [48, 62, 1.3],
  [56, 64.5, 1.3],
  [53, 69, 1.1],
  [61, 60.5, 1.1],
  [43, 57, 1.1],
  [65.5, 56, 1.1],
] as const;

function Head({ ol }: { ol: boolean }) {
  return (
    <g transform={HEAD_SHIFT}>
      <g transform="translate(3 0)">
        <path {...outlined(ol, C.base)} d="M45.5 25 C42 16 41 6 43.5 0.5 Q45 -1 46.5 0.5 C51 5 56 10 59.5 16 Z" />
        <path {...outlined(ol, C.base)} d="M78.5 25 C82 16 83 6 80.5 0.5 Q79 -1 77.5 0.5 C73 5 68 10 64.5 16 Z" />
        {!ol && (
          <>
            <path fill={EAR_IN} d="M47 21 C45 14 44.5 8 46 4 C49.5 7.5 53 11 55.5 15.5 Z" />
            <path fill={EAR_IN} d="M77 21 C79 14 79.5 8 78 4 C74.5 7.5 71 11 68.5 15.5 Z" />
          </>
        )}
      </g>
      <circle data-mark={MARK.head} {...paint(ol, C.base)} cx="62" cy="36" r="20" />
      {!ol && (
        <g transform={FACE}>
          <path fill={C.light} d="M59 16.5 C61 16 63 16 65 16.5 L65.5 30 C72 33 74.5 40 72.5 47 C70.5 53.5 53.5 53.5 51.5 47 C49.5 40 52 33 58.5 30 Z" />
          <Blush a={47} b={77} y={43} />
          <Mouth y={46} />
          <ellipse fill={INK} cx="62" cy="41.5" rx="3.6" ry="2.7" />
          <DotEyes a={54} b={70} y0={34} />
        </g>
      )}
    </g>
  );
}

/** 턱 밑 삼각 반다나. 머리보다 먼저 그려 턱이 덮는다 */
function Bandana() {
  return (
    <g transform={AT}>
      <BandanaShape />
    </g>
  );
}

/** 반다나 모양. 머리와 같은 좌표다 */
function BandanaShape() {
  return (
    <g>
      <path fill={BANDANA} stroke={INK} strokeWidth="2" strokeLinejoin="round" d="M36.5 47 Q54 63 71.5 47 L69 55.5 Q61.5 66 54 72.5 Q46.5 66 39 55.5 Z" />
      <g fill="#fff">
        {DOTS.map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />
        ))}
      </g>
    </g>
  );
}

export const pote: CharacterArt = {
  coat: C,
  ground: G,
  waist: [57, 85],
  faceBox: "24 -4 66 66",
  headCenter: [54, 38],
  Neckwear: { behindHead: true, draw: () => <BandanaShape /> },
  Face: () => (
    <>
      <Head ol />
      <Head ol={false} />
    </>
  ),
  Rear: ({ ol }) => (
    <g className={styles.rear}>
      {!ol && <Shadow cx={38} ground={G} />}
      <g transform="translate(-9 -2)">
        <path className={styles.tail} {...paint(ol, C.base)} d="M22 62 C15 62 12 57 14.5 53.5 C17 50.5 22 54 26 59 Z" />
      </g>
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, C.far)} d={paw(39, 82, 12.5, G)} />
      <path {...paint(ol, C.base)} d="M61 56 L35 56 C16 56 7 63.5 7 74 C7 84.5 17 90 33 90 L61 86 Z" />
      {!ol && <path fill={C.light} d="M9.5 68 C8 78 13 86.5 24 88.5 C18.5 82 17.5 75 19.5 67.5 C16 64.5 11.5 64.5 9.5 68 Z" />}
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, C.leg)} d={paw(21, 84, 13, G)} />
    </g>
  ),
  Front: ({ ol }) => (
    <g className={styles.front}>
      {!ol && <Shadow cx={26} ground={G} />}
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, C.far)} d={paw(8, 82, 12.5, G)} />
      <path {...paint(ol, C.base)} d="M-1 57 L22 57 C37 57 47 65 47 75 C47 83 39 88 28 88 L-1 85 Z" />
      {!ol && (
        <path
          fill={C.light}
          d="M25 60 C38 61 46 68 46.5 77 C47 84 40 88.5 31 88.5 C27 87 25.5 83.5 27.5 80 C24 76.5 24.5 70.5 27 67 C24.5 65 24 62.5 25 60 Z"
        />
      )}
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, C.leg)} d={paw(25, 85, 13, G)} />
      <path {...paint(ol, C.base)} d={NECK} />
      {!ol && <Bandana />}
      <HeadAt at={AT}>
        <Head ol={ol} />
      </HeadAt>
    </g>
  ),
};
