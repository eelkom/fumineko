"use client";

import { useTranslations } from "next-intl";
import { memo, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { PetLink } from "@/entities/pet/Pet";
import { SvgStampFrame } from "@/entities/stamp/Stamp";
import { linkColor } from "@/shared/lib/colors";
import type { StageView } from "./useStageView";
import styles from "./Today.module.css";

/** S 우표 한 칸(8×10)과 칸 사이(3) */
const CELL = 8;
const PITCH = 11;
const HEIGHT = 10;
/** 띠의 가장 큰 폭. 마디가 많아 넘치면 칸을 좁혀 모든 마디를 이 안에 넣는다 */
const BAND_MAX = 120;

/**
 * 무대 아래 지나온 마디 띠. 모든 마디가 꼬리부터 머리 순서로 S 우표 한 칸씩이고, 지금 무대에 보이는 칸을 갈색 테두리로 감싼다.
 * 누르면 무대가 그 자리로 간다. 키보드로는 화살표로 한 마디씩, Home·End로 양 끝까지 간다
 */
export function SegmentBand({ links, view, onGo }: { links: readonly PetLink[]; view: StageView | null; onGo: (index: number) => void }) {
  const t = useTranslations("today");
  // 키보드로 마지막에 간 칸. 무대 끝에 닿아 보이는 범위가 더 바뀌지 않아도 한 칸씩 끝까지 간다
  const [cursor, setCursor] = useState<number | null>(null);
  const n = links.length;
  if (n === 0) return null;
  const width = n * PITCH - (PITCH - CELL);
  // 무대를 재기 전에는 처음 그리는 자리(머리 쪽 마지막 칸)가 보인다고 둔다
  const shown = view ?? { first: n - 1, last: n - 1 };
  // 손으로 무대를 밀어 키보드로 간 칸이 보이지 않게 되면 보이는 가운데부터 다시 센다
  const at = cursor !== null && cursor >= shown.first && cursor <= shown.last && cursor < n ? cursor : Math.round((shown.first + shown.last) / 2);
  const go = (index: number) => {
    const to = Math.min(n - 1, Math.max(0, index));
    setCursor(to);
    onGo(to);
  };

  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    go(Math.floor(((e.clientX - box.left) / box.width) * n));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step: Record<string, number> = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: n - 1 };
    const to = step[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };

  return (
    <div
      className={styles.band}
      role="slider"
      tabIndex={0}
      aria-label={t("band")}
      aria-valuemin={1}
      aria-valuemax={n}
      aria-valuenow={at + 1}
      aria-valuetext={t("bandValue", { first: shown.first + 1, last: shown.last + 1, total: n })}
      onClick={onClick}
      onKeyDown={onKeyDown}
    >
      <svg style={{ width: Math.min(width, BAND_MAX) }} height={HEIGHT + 4} viewBox={`-1 -2 ${width + 2} ${HEIGHT + 4}`} preserveAspectRatio="none" aria-hidden="true">
        <BandCells links={links} />
        <rect
          className={styles.bandView}
          x={shown.first * PITCH - 1.5}
          y={-1.5}
          width={(shown.last - shown.first) * PITCH + CELL + 3}
          height={HEIGHT + 3}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

/** 띠의 칸들. 무대를 밀 때마다 바뀌는 것은 테두리뿐이라, 마디 목록이 같으면 칸은 다시 그리지 않는다 */
const BandCells = memo(function BandCells({ links }: { links: readonly PetLink[] }) {
  return links.map((l, k) => <SvgStampFrame key={l.id} size="S" ground={l.ground ?? linkColor("gift")} x={k * PITCH} y={0} width={CELL} height={HEIGHT} />);
});
