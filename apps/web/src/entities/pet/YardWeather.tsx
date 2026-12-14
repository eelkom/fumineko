"use client";

import type { YardTheme } from "@fumineko/domain";
import { useRef, useSyncExternalStore, type CSSProperties } from "react";
import { usePauseWhenOffscreen } from "./usePauseWhenOffscreen";
import styles from "./YardWeather.module.css";

/** 무대 폭의 기준(Figma 마당 무대 252:9392). 가로 자리는 이 폭에 대한 비율로 놓는다 */
const STAGE_W = 343;
/** 위에서 다시 나오는 자리. 무대 위 가장자리 바로 바깥이다 */
const TOP = -8;

/** 눈송이 [가운데 x, 가운데 y, 지름]. 앞 일곱은 Figma 눈 오는 마당(252:9393)의 자리, 뒤 셋은 메모(9~12개, 4px도 있음)에 맞춰 더한 작은 눈이다 */
const SNOW: readonly (readonly [number, number, number])[] = [
  [95, 30, 4.8],
  [150, 70, 4.8],
  [200, 45, 4.8],
  [260, 80, 4.8],
  [310, 55, 4.8],
  [180, 110, 4.8],
  [120, 120, 4.8],
  [22, 78, 4],
  [232, 102, 4],
  [335, 100, 4],
];
/** 벚꽃잎 [가운데 x, 가운데 y, 기운 각도]. Figma 벚꽃 마당(252:9523)의 꽃잎 중 메모의 수(8~10개)만큼 고르게 고른 자리다 */
const PETALS: readonly (readonly [number, number, number])[] = [
  [119, 48, -24],
  [315, 89, 136],
  [164, 178, -101],
  [15, 169, -96],
  [286, 43, 85],
  [265, 76, 114],
  [242, 26, -97],
  [171, 107, 100],
  [107, 15, 163],
  [68, 177, -32],
];
/** 메모(252:9626)의 빠르기. 눈은 땅까지 약 5초이고 작은 눈은 조금 느리다. 꽃잎은 약 4초에 오른쪽으로 비스듬히 흐른다 */
const SNOW_SECONDS = 5;
const SMALL_SNOW_SECONDS = 6;
const PETAL_SECONDS = 4;
/** 꽃잎이 한 번 내려오는 동안 오른쪽으로 흐르는 거리 */
const PETAL_DRIFT = 28;

const subscribeVisibility = (onChange: () => void) => {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
};
const documentHidden = () => document.visibilityState === "hidden";

/**
 * 한 알이 그림의 자리(y)에서 시작하도록 떨어지는 길과 늦춤을 정한다. 위(TOP)에서 땅(ground)까지 고르게 내려오므로,
 * 늦춤을 음수로 주면 처음 그린 화면이 Figma 그림과 같고 움직임을 멈춰도 그 그림이 남는다
 */
function fallOf(y: number, ground: number, seconds: number, drift = 0): CSSProperties {
  const progress = (y - TOP) / (ground - TOP);
  return {
    "--fall-from": `${TOP - y}px`,
    "--fall-to": `${ground - y}px`,
    "--drift-from": `${-progress * drift}px`,
    "--drift-to": `${(1 - progress) * drift}px`,
    "--fall-seconds": `${seconds}s`,
    "--fall-delay": `${-progress * seconds}s`,
  } as CSSProperties;
}

/**
 * 단골이 고른 마당 테마의 날씨. 눈 오는 마당은 눈이, 벚꽃 마당은 꽃잎이 무대 위에서 땅(ground, 무대 위에서 잰 px)까지 내리고
 * 땅에 닿으면 위에서 다시 나온다. 무대를 넘지 않고 후미와 집 앞을 지나간다.
 * 동작 줄이기 설정이거나, 무대가 화면 밖이거나, 앱이 뒤에 있으면 멈춘다. still이면 처음부터 멈춘 한 장면이다(꾸미기 칸 그림)
 */
export function YardWeather({ theme, ground, still = false }: { theme: YardTheme; ground: number; still?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  usePauseWhenOffscreen(ref);
  const hidden = useSyncExternalStore(subscribeVisibility, documentHidden, () => false);
  return (
    <div
      ref={ref}
      className={styles.weather}
      data-weather={theme}
      data-still={still ? "" : undefined}
      data-hidden={hidden ? "" : undefined}
      aria-hidden="true"
    >
      {theme === "snow"
        ? SNOW.map(([x, y, size]) => (
            <span key={`${x}-${y}`} className={styles.flake} style={{ left: `${(x / STAGE_W) * 100}%`, top: y, ...fallOf(y, ground, size < 4.8 ? SMALL_SNOW_SECONDS : SNOW_SECONDS) }}>
              <span className={styles.sway}>
                <svg width={size + 2} height={size + 2} viewBox={`${-size / 2 - 1} ${-size / 2 - 1} ${size + 2} ${size + 2}`}>
                  <circle r={size / 2} fill="var(--color-stage)" stroke="var(--color-brown)" strokeWidth="1" />
                </svg>
              </span>
            </span>
          ))
        : PETALS.map(([x, y, turn]) => (
            <span key={`${x}-${y}`} className={styles.petal} style={{ left: `${(x / STAGE_W) * 100}%`, top: y, ...fallOf(y, ground, PETAL_SECONDS, PETAL_DRIFT) }}>
              <span className={styles.spin} style={{ "--turn": `${turn}deg` } as CSSProperties}>
                <svg width="9" height="8" viewBox="-4.5 -4 9 8">
                  <path d="M-3.5 0C-.5-4 3.5-3 3.5 0 3.5 3-.5 4-3.5 0Z" fill="var(--color-mood-5)" stroke="var(--color-brown)" strokeWidth="1" />
                </svg>
              </span>
            </span>
          ))}
    </div>
  );
}
