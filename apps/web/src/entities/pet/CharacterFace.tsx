import type { CharacterId } from "@fumineko/domain";
import type { Expression } from "./expression";
import { CHARACTER_ART } from "./art/index";
import { HandLine } from "./HandLine";
import styles from "./Pet.module.css";

/** 정사각 칸에 맞춘 얼굴 하나. 오늘 무대 후미와 같은 손 선이다. 고르기 칸이나 축하 창 같은 작은 자리에 쓴다. 이름은 곁에 글로 두므로 그림은 읽지 않는다 */
export function CharacterFace({ character, size, expression }: { character: CharacterId; size: number; expression?: Expression }) {
  const { Face, faceBox } = CHARACTER_ART[character];
  const [x = 0, y = 0, w = 0, h = 0] = faceBox.split(" ").map(Number);
  const side = Math.max(w, h) * 1.12;
  const box = `${x + w / 2 - side / 2} ${y + h / 2 - side / 2} ${side} ${side}`;
  return (
    <svg className={styles.pet} width={size} height={size} viewBox={box} aria-hidden="true">
      <HandLine>
        <Face expression={expression} />
      </HandLine>
    </svg>
  );
}
