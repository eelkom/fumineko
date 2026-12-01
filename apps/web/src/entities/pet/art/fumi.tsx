import { MARK } from "../parts";
import styles from "../Pet.module.css";
import type { Expression } from "../expression";
import { BIG, EAR_IN, FACE, GOLD, HEAD_SHIFT, HeadAt, INK, outlined, paint, paw, Shadow, Whiskers, type Coat } from "./common";
import { FaceParts, type FaceSpot } from "./face";
import type { CharacterArt } from "./types";

/**
 * 후미. 프로토타입 회색 고양이 얼굴(이마 세 줄 무늬)에 짧고 통통한 고양이 몸, 굵은 꼬리.
 * 목에는 가는 빨간 목줄과 봉투를 달고, 봉투 봉인만 그날 기분 색을 따른다.
 */
const C: Coat = { base: "#DAD5CD", far: "#C9C2B8", leg: "#DAD5CD", dark: "#9E958A", light: "#F2EEE8" };
const G = 101;
const COLLAR = "var(--color-collar)";
const NECK = "M12 64 C16 58 26 54 38 53 C46 52.5 52 55 55 58 C51 66 43 72 33 73 C25 74 17 70 12 64 Z";
const CHEST = "M-1 57 L22 57 C37 57 47 65 47 75 C47 83 39 88 28 88 L-1 85 Z";
const AT = `translate(-3 8) ${BIG}`;
const SPOT: FaceSpot = { eyes: [53, 71], eyeY: 37.5, mouthY: 46, blush: { a: 47, b: 77, y: 45 } };

function Head({ ol, expression = "base" }: { ol: boolean; expression?: Expression | undefined }) {
  return (
    <g transform={HEAD_SHIFT}>
      <g transform="translate(3 0)">
        <path {...outlined(ol, C.base)} d="M43 28 C41 20 41 11 43.5 6 Q45 4.5 46.8 5.8 C51 9 55.5 13 59 19 Z" />
        <path {...outlined(ol, C.base)} d="M81 28 C83 20 83 11 80.5 6 Q79 4.5 77.2 5.8 C73 9 68.5 13 65 19 Z" />
        {!ol && (
          <>
            <path fill={EAR_IN} d="M45.5 23.5 C44.5 18 44.5 13 46 9.5 C49 12 52 14.5 54.5 18 Z" />
            <path fill={EAR_IN} d="M78.5 23.5 C79.5 18 79.5 13 78 9.5 C75 12 72 14.5 69.5 18 Z" />
          </>
        )}
      </g>
      <ellipse data-mark={MARK.head} {...paint(ol, C.base)} cx="62" cy="38" rx="23" ry="20" />
      {!ol && (
        <g transform={FACE}>
          <path data-mark={MARK.stripes} d="M56 20.5 l1 5 M62 19.5 v5.5 M68 20.5 l-1 5" stroke={C.dark} strokeWidth="2" strokeLinecap="round" />
          <FaceParts expression={expression} spot={SPOT} />
          <path fill="#E88C8C" stroke={INK} strokeWidth="1" strokeLinejoin="round" d="M59.5 41.5 h5 l-2.5 3 Z" />
          <Whiskers y={42} />
        </g>
      )}
    </g>
  );
}

/** 목줄은 머리와 같은 좌표에서 그려 머리와 함께 움직이고, 목과 가슴 모양으로 잘라 몸 밖으로 나가지 않는다 */
function Collar({ clipId }: { clipId: string }) {
  const band = "M28.3 46.1 A26.6 23.6 0 0 0 56.3 63.5";
  return (
    <g data-mark={MARK.collar}>
      <clipPath id={clipId}>
        <path d={NECK} />
        <path d={CHEST} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        <g transform={AT}>
          <path d={band} fill="none" stroke={INK} strokeWidth="5.4" />
          <path d={band} fill="none" stroke={COLLAR} strokeWidth="3" />
          <path d="M30.6 49.5 A25.2 22.2 0 0 0 40.6 59.4" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth=".8" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}

function Envelope({ moodColor }: { moodColor: string }) {
  return (
    <g transform={AT}>
      <circle cx="41.5" cy="63.4" r="1.5" fill="none" stroke={GOLD} strokeWidth="1.1" />
      <g data-mark={MARK.envelope} transform="translate(41.5 70.3) rotate(-4)">
        <rect x="-5.8" y="-5.4" width="11.6" height="8.4" rx="1.3" fill="#fff" stroke={INK} strokeWidth="1.1" />
        <path d="M-5.2 -4.8 L0 -1.2 L5.2 -4.8" fill="none" stroke={INK} strokeWidth=".9" strokeLinejoin="round" />
        <circle data-mark={MARK.seal} cx="0" cy="-.9" r="1.5" fill={moodColor} stroke={INK} strokeWidth=".6" />
      </g>
    </g>
  );
}

export const fumi: CharacterArt = {
  coat: C,
  ground: G,
  waist: [57, 85],
  faceBox: "22 -2 70 66",
  headCenter: [54, 40],
  Face: ({ expression } = {}) => (
    <>
      <Head ol />
      <Head ol={false} expression={expression} />
    </>
  ),
  Rear: ({ ol }) => (
    <g className={styles.rear}>
      {!ol && <Shadow cx={38} ground={G} />}
      <g className={styles.tail}>
        <path d="M24 66 C10 66 3 56 4 42 C5 32 10 25 16 25" fill="none" strokeLinecap="round" stroke={ol ? INK : C.base} strokeWidth={ol ? 12.6 : 8} />
        {!ol && <path d="M6.5 38 l6 1.5 M5 47 l6.5 .5" stroke={C.dark} strokeWidth="2" strokeLinecap="round" />}
      </g>
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, C.far)} d={paw(40, 80, 11, G)} />
      <path {...paint(ol, C.base)} d="M61 57 L36 57 C20 57 12 64 12 73 C12 82 20 87 34 87 L61 85 Z" />
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, C.leg)} d={paw(22, 82, 12, G)} />
    </g>
  ),
  Front: ({ ol, moodColor, clipId, expression }) => (
    <g className={styles.front}>
      {!ol && <Shadow cx={26} ground={G} />}
      <path className={`${styles.leg} ${styles.legA}`} {...paint(ol, C.far)} d={paw(9, 80, 11, G)} />
      <path {...paint(ol, C.base)} d={CHEST} />
      {!ol && <path fill={C.light} d="M30 62 C38 64 44 69 44 76 C44 82 38 85 31 85 C34 78 34 69 30 62 Z" />}
      <path className={`${styles.leg} ${styles.legB}`} {...paint(ol, C.leg)} d={paw(26, 84, 12, G)} />
      <path {...paint(ol, C.base)} d={NECK} />
      {!ol && <Collar clipId={clipId} />}
      <HeadAt at={AT}>
        <Head ol={ol} expression={expression} />
      </HeadAt>
      {!ol && <Envelope moodColor={moodColor} />}
    </g>
  ),
};
