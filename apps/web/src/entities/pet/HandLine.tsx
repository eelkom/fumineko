import { useId, type ReactNode } from "react";

/**
 * 후미 손 선의 흔들림. 값은 그림 좌표 단위라, 후미 그림 좌표(오늘 무대 후미의 viewBox 단위)로 그린 그림 안에 두어야
 * 어디서나 같은 정도로 흔들린다.
 */
export const HAND_LINE = { baseFrequency: 0.05, numOctaves: 2, seed: 3, scale: 2.2 } as const;

/**
 * 필터가 그리는 범위. 그림 상자(선 굵기를 빼고 잰다)보다 넉넉해야 선이 잘리지 않는다. 큰 그림은 좁은 범위로
 * 계산 면적을 줄이고, 굵은 선이 상자 밖으로 크게 나가는 작은 그림(담장 아래 꼬리)만 넓은 범위를 쓴다
 */
export const HAND_LINE_REGION = {
  fit: { x: "-5%", y: "-5%", width: "110%", height: "110%" },
  wide: { x: "-50%", y: "-50%", width: "200%", height: "200%" },
} as const;

/**
 * 손으로 그린 선처럼 안의 그림을 살짝 흔든다. 외곽선 층과 채움 층을 한 묶음으로 감싸야 서로 어긋나지 않는다.
 * 필터는 이 그림과 같은 svg 안에 두므로 svg 하나만 이미지로 옮겨 그려도(공유 카드) 같은 손 선이 남는다
 */
export function HandLine({ children, region = "fit" }: { children: ReactNode; region?: keyof typeof HAND_LINE_REGION }) {
  // useId의 ":"는 url(#...) 참조를 깨므로 글자와 숫자만 남긴다
  const filterId = `hand${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const box = HAND_LINE_REGION[region];
  return (
    <>
      <defs>
        <filter id={filterId} x={box.x} y={box.y} width={box.width} height={box.height}>
          <feTurbulence type="fractalNoise" baseFrequency={HAND_LINE.baseFrequency} numOctaves={HAND_LINE.numOctaves} seed={HAND_LINE.seed} />
          <feDisplacementMap in="SourceGraphic" scale={HAND_LINE.scale} />
        </filter>
      </defs>
      <g data-hand-line filter={`url(#${filterId})`}>
        {children}
      </g>
    </>
  );
}
