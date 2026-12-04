import type { Expression } from "../expression";
import styles from "../Pet.module.css";
import { FaceChange } from "./FaceChange";
import { BASE_EYE_R, Blush, DotEyes, INK, Mouth, Shine, TONGUE } from "./common";

/** 얼굴 부위 자리. 눈 두 개의 가운데 x(a, b)와 눈 높이, 입 높이, 볼 홍조 자리. 입은 얼굴 가운데(x 62)에 둔다 */
export interface FaceSpot {
  eyes: readonly [a: number, b: number];
  eyeY: number;
  mouthY: number;
  blush: { a: number; b: number; y: number };
}

const MID = 62;
const line = (width: number) => ({ stroke: INK, strokeWidth: width, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const });

/** 점 눈. dy만큼 내리고 r로 크기를 키운다(BASE_EYE_R 이상). 반짝임이 없는 점 눈도 있다 */
function Dots({ spot, r = BASE_EYE_R, dy = 0, shine = true }: { spot: FaceSpot; r?: number; dy?: number; shine?: boolean }) {
  const y = spot.eyeY + dy;
  return (
    <g className={styles.blink}>
      {spot.eyes.map((x) => (
        <g key={x}>
          <circle fill={INK} cx={x} cy={y} r={r} />
          {shine && <Shine x={x} y={y} r={r} />}
        </g>
      ))}
    </g>
  );
}

/** 감은 눈 한 쌍. 눈 자리마다 같은 선을 긋는다 */
function Lids({ spot, d, width }: { spot: FaceSpot; d: (x: number, y: number) => string; width: number }) {
  return <path {...line(width)} d={spot.eyes.map((x) => d(x, spot.eyeY)).join(" ")} />;
}

/** 웃는 눈(위로 둥근 선) */
const smileLid = (x: number, y: number) => `M${x - 3.6} ${y + 1.1} C${x - 1.2} ${y - 2} ${x + 1.2} ${y - 2} ${x + 3.6} ${y + 1.1}`;

/** 벌린 입. depth만큼 아래로 열린다 */
function OpenMouth({ y, depth }: { y: number; depth: number }) {
  return <path fill={TONGUE} stroke={INK} strokeWidth="1.3" strokeLinejoin="round" d={`M${MID - 3.6} ${y} C${MID - 1.2} ${y + depth} ${MID + 1.2} ${y + depth} ${MID + 3.6} ${y} Z`} />;
}

/**
 * 표정 하나의 눈, 입, 볼 홍조. 눈썹은 없다. 모양은 Figma 후미 얼굴 컴포넌트를 얼굴 좌표로 옮긴 값이다.
 * 표정이 바뀌면 새 얼굴이 motion.duration.face 동안 나타나고, 동작 줄이기면 바로 바뀐다.
 * 처음 그릴 때(화면에 들어올 때)는 나타나는 움직임 없이 바로 보인다.
 */
export function FaceParts({ expression, spot }: { expression: Expression; spot: FaceSpot }) {
  const { mouthY: y } = spot;
  const flushed = expression === "great" || expression === "reply";
  return (
    <FaceChange expression={expression}>
      <Blush {...spot.blush} opacity={flushed ? 0.9 : 0.6} />
      {expression === "base" && (
        <>
          <Mouth y={y} />
          <DotEyes a={spot.eyes[0]} b={spot.eyes[1]} y0={spot.eyeY - 1} />
        </>
      )}
      {expression === "hard" && (
        <>
          <path {...line(1.5)} d={`M${MID - 3} ${y + 1.6} C${MID - 1} ${y + 0.4} ${MID + 1} ${y + 0.4} ${MID + 3} ${y + 1.6}`} />
          <Dots spot={spot} dy={1.5} />
        </>
      )}
      {expression === "meh" && (
        <>
          <path {...line(1.5)} d={`M${MID - 3.4} ${y + 0.8} H${MID + 3.4}`} />
          <Dots spot={spot} shine={false} />
        </>
      )}
      {expression === "okay" && (
        <>
          <WMouth y={y} />
          <Lids spot={spot} width={1.7} d={(x, ey) => `M${x - 3.4} ${ey + 0.5} C${x - 1.1} ${ey - 1.2} ${x + 1.1} ${ey - 1.2} ${x + 3.4} ${ey + 0.5}`} />
        </>
      )}
      {expression === "good" && (
        <>
          <WMouth y={y} />
          <Lids spot={spot} width={1.8} d={smileLid} />
        </>
      )}
      {expression === "great" && (
        <>
          <OpenMouth y={y} depth={4.3} />
          <Dots spot={spot} r={3.7} dy={-0.3} />
        </>
      )}
      {expression === "reply" && (
        <>
          <OpenMouth y={y} depth={3.3} />
          <Lids spot={spot} width={1.8} d={smileLid} />
        </>
      )}
      {expression === "rest" && (
        <>
          <path {...line(1.4)} d={`M${MID - 1.8} ${y + 1} C${MID - 0.6} ${y + 1.9} ${MID + 0.6} ${y + 1.9} ${MID + 1.8} ${y + 1}`} />
          <path fill={INK} d={spot.eyes.map((x) => `M${x - 3.2} ${spot.eyeY + 0.1} A3.2 3.2 0 0 0 ${x + 3.2} ${spot.eyeY + 0.1} Z`).join(" ")} />
          <Lids spot={spot} width={1.7} d={(x, ey) => `M${x - 4} ${ey + 0.1} H${x + 4}`} />
        </>
      )}
      {expression === "sleep" && (
        <>
          <path {...line(1.3)} d={`M${MID - 1.4} ${y + 0.8} C${MID - 0.5} ${y + 1.6} ${MID + 0.5} ${y + 1.6} ${MID + 1.4} ${y + 0.8}`} />
          <Lids spot={spot} width={1.7} d={(x, ey) => `M${x - 3.4} ${ey - 0.3} C${x - 1.1} ${ey + 1.6} ${x + 1.1} ${ey + 1.6} ${x + 3.4} ${ey - 0.3}`} />
          <Zzz x={spot.eyes[1] + 22.7} y={spot.eyeY - 26.7} />
        </>
      )}
    </FaceChange>
  );
}

/** 늘 보이는 w 입(혀 없이) */
function WMouth({ y }: { y: number }) {
  return <path {...line(1.5)} d={`M${MID - 5} ${y} q2.5 2.6 5 0 q2.5 2.6 5 0`} />;
}

/** 잠든 얼굴 머리 위의 z 둘 */
function Zzz({ x, y }: { x: number; y: number }) {
  return <path {...line(1.4)} d={`M${x} ${y} h5.6 l-5.6 5.9 h5.6 M${x + 8.5} ${y - 8.5} h4.2 l-4.2 4.6 h4.2`} />;
}
