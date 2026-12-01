import { MARK } from "../parts";
import styles from "../Pet.module.css";
import { BIG, BLUSH, HeadAt, INK, outlined, paint, paw, Shadow, Shine, TONGUE, type Coat } from "./common";
import type { CharacterArt } from "./types";

/**
 * 소바. 옆얼굴에 늘어진 귀, 앞으로 나온 주둥이를 가진 개 얼굴에 넷 중 가장 짧은 다리, 앞다리 사이로 내려온 가슴.
 * 소품은 그날 기분 색 목도리다.
 */
const C: Coat = { base: "#C97A45", far: "#A9622F", leg: "#C97A45", dark: "#7E3F1E", light: "#E6AA78" };
const G = 98;
const AT = `translate(1 3) ${BIG}`;

function Head({ ol }: { ol: boolean }) {
  return (
    <>
      <circle data-mark={MARK.head} {...paint(ol, C.base)} cx="56" cy="39" r="22" />
      <ellipse data-mark={MARK.head} {...paint(ol, C.base)} cx="76" cy="48" rx="12.5" ry="9" />
      {!ol && (
        <>
          <ellipse fill={C.light} cx="78" cy="51" rx="9" ry="5" />
          <ellipse fill={BLUSH} opacity=".6" cx="67" cy="49.5" rx="4" ry="2.4" />
          <path className={styles.tongue} fill={TONGUE} stroke={INK} strokeWidth="1.2" d="M79.5 53.4 Q79.8 58.6 82.3 58.4 Q84.8 58.2 84.6 53 Z" />
          <path d="M86.3 48.6 C86.3 51 85.2 52.6 83 53.2 C80.5 53.9 78 53.4 76.4 51.6 Q75.8 50.9 75.7 50" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <ellipse fill={INK} cx="86.5" cy="45.5" rx="3.8" ry="3" />
          <g className={styles.eye}>
            <circle fill={INK} cx="66" cy="39" r="4" />
            <Shine x={66} y={39} r={4} />
          </g>
        </>
      )}
      <g className={styles.ear}>
        <path
          {...outlined(ol, C.dark)}
          d="M46 23 C38 25 34.5 37 35.5 51 C36.5 63 42 70 48.5 68 C54.5 66 55.5 55 54.5 44 C54 35 52 27 46 23 Z"
        />
      </g>
    </>
  );
}

function Scarf({ moodColor }: { moodColor: string }) {
  return (
    <g transform={AT}>
      <ScarfShape moodColor={moodColor} />
    </g>
  );
}

/** 목도리 모양. 머리와 같은 좌표다 */
function ScarfShape({ moodColor }: { moodColor: string }) {
  return (
    <g>
      <g transform="translate(46 60) scale(1.3) translate(-46 -60)">
        <g stroke={INK} strokeWidth="2" strokeLinejoin="round" fill={moodColor}>
          <path d="M33 52 C39 58 48 61 56 58.5 L57.5 64.5 C48 67.5 38.5 64.5 30.5 58 Z" />
          <path d="M39 61 L35 73 L43.5 69.5 Z" />
        </g>
        <path d="M35 57.5 C41 62 48 63.5 55 61.5" stroke="#fff" strokeOpacity=".6" strokeWidth="1.1" fill="none" strokeDasharray="1.6 2.2" strokeLinecap="round" />
      </g>
    </g>
  );
}

export const soba: CharacterArt = {
  coat: C,
  ground: G,
  waist: [57, 85],
  faceBox: "30 14 64 60",
  headCenter: [61.25, 39],
  // 앞몸에서는 목이 머리 왼쪽 뒤에 있어, 머리만 얹을 때는 띠를 턱 아래 목에 두르고 매듭 끝을 두 앞발 사이로 늘어뜨린다
  Neckwear: {
    behindHead: false,
    draw: (moodColor) => (
      <g transform="translate(62 59) rotate(-12) translate(-44.6 -58)">
        <ScarfShape moodColor={moodColor} />
      </g>
    ),
  },
  Face: () => (
    <>
      <Head ol />
      <Head ol={false} />
    </>
  ),
  Rear: ({ ol }) => (
    <g className={styles.rear}>
      {!ol && <Shadow cx={38} ground={G} />}
      <g transform="translate(-1 -1)">
        <path className={styles.tail} {...paint(ol, C.base)} d="M21 64 C12 60 8 50 10 40 C11 35.5 16 36.5 15.5 41 C14.5 49 18 56 25 60 Z" />
      </g>
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, C.far)} d={paw(40, 80, 10.5, G)} />
      <path {...paint(ol, C.base)} d="M61 57 L34 57 C21 57 15 64 15 72 C15 80 21 85 33 85 L61 85 Z" />
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, C.leg)} d={paw(23, 81, 11.5, G)} />
    </g>
  ),
  Front: ({ ol, moodColor }) => (
    <g className={styles.front}>
      {!ol && <Shadow cx={26} ground={G} />}
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, C.far)} d={paw(10, 82, 10.5, G)} />
      <path {...paint(ol, C.base)} d="M-1 57 L22 57 C39 57 49 66 49 76 C49 84.5 42 89.5 32 89.5 C22 89.5 12 88 5 86 L-1 85 Z" />
      {!ol && <path fill={C.light} d="M31 63 C40 66 46 71 46 77 C46 83.5 40 87.5 33 88 C36 81 36 71 31 63 Z" />}
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, C.leg)} d={paw(27, 84, 11.5, G)} />
      <path {...paint(ol, C.base)} d="M14 64 C18 54 28 47 40 46 C48 45.5 54 48 57 52 C52 62 44 70 34 72 C26 73.5 18 70 14 64 Z" />
      <HeadAt at={AT}>
        <Head ol={ol} />
      </HeadAt>
      {!ol && <Scarf moodColor={moodColor} />}
    </g>
  ),
};
