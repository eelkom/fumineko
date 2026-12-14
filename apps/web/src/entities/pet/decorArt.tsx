import type { HeadWear, NeckWear } from "@fumineko/domain";
import type { ReactNode } from "react";

/** 꾸미기 첫 벌의 옷 하나 */
export type DecorItem = HeadWear | NeckWear;
/** 꾸미기 첫 벌 가운데 후미 탭에 늘어놓는 다섯 가지. 순서가 칸 순서다 */
export const DECOR_ITEMS = ["hat", "scarf", "beret", "nightcap", "pin"] as const satisfies readonly DecorItem[];

const BROWN = "var(--color-brown)";

type Box = { x: number; y: number; w: number; h: number };
/**
 * 테두리 안 60px 칸에서 짧은 후미 그림과 소품의 자리. 소품은 Figma 252:2575 묶음의 좌표를 그대로 옮긴다.
 * 짧은 후미 그림(viewBox 156x130, 높이 FUMI_HEIGHT)은 그림 비율을 바꾸지 않고, 윤곽선이 Figma 252:2577과 같은 자리에 오게 둔다:
 * 귀 끝 23.1, 몸 아래 49.4, 머리 오른쪽 끝 48.3. 그림의 윤곽은 viewBox에서 y 54~111.5, 머리 끝 x 142.5이므로
 * 배율은 (49.4 - 23.1) / 57.5 = 0.4574(높이 130 × 0.4574 = 59.5), 자리는 x 48.3 - 142.5 × 0.4574, y 23.1 - 54 × 0.4574다. 꼬리는 칸 왼쪽 밖으로 잘린다. 목도리 칸만 Figma에서 후미가 1.8px 오른쪽에 있다
 */
export const FUMI_HEIGHT = 59.5;
const FUMI = { x: -16.9, y: -1.6 } as const;
const HEAD_ITEM: Box = { x: 14.6, y: 17.9, w: 31, h: 17 };
export const DECOR_PLACE: Readonly<Record<DecorItem, { fumi: { x: number; y: number }; item: Box }>> = {
  hat: { fumi: FUMI, item: HEAD_ITEM },
  scarf: { fumi: { x: FUMI.x + 1.8, y: FUMI.y }, item: { x: 2.7, y: 31.8, w: 12, h: 23 } },
  beret: { fumi: FUMI, item: HEAD_ITEM },
  // 고깔은 끝의 방울이 챙보다 높아 그림 높이가 1px 크다(Figma 252:2617)
  nightcap: { fumi: FUMI, item: { ...HEAD_ITEM, h: 18 } },
  pin: { fumi: FUMI, item: HEAD_ITEM },
  // 리본과 초록 목도리는 후미 탭 칸에 없어, 꾸미기 화면 칸(Figma 252:9301, 252:9727)에서 같은 자리의 옷(방울 모자, 노란 목도리)과 겹치는 자리에 둔다
  ribbon: { fumi: FUMI, item: HEAD_ITEM },
  greenScarf: { fumi: { x: FUMI.x + 1.8, y: FUMI.y }, item: { x: 2.7, y: 31.8, w: 12, h: 23 } },
};

const stroke = { stroke: BROWN, strokeWidth: 1.13, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const blossom = (cx: number, cy: number) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="2.16" fill="#F7C3D0" {...stroke} />;

/** 목도리(Figma 252:2594). 노란 띠와 초록 띠(252:9727)는 색만 다르다 */
function scarf(color: string) {
  return (
    <>
      <path d="M3.1 1C5.1.3 6.9.5 8.2 1.5V15.9C6.5 16.6 4.8 16.6 3.1 15.9V1Z" fill={color} {...stroke} />
      <path d="M4.1 14.4L1.5 21.6 6.2 21.1 7.2 15.4 4.1 14.4Z" fill={color} {...stroke} />
    </>
  );
}

/** 소품 선은 Figma 252:2581, 252:2594, 252:2606, 252:2617, 252:2631, 252:9301, 252:9727의 벡터를 옮긴다 */
export const DECOR_ART: Readonly<Record<DecorItem, ReactNode>> = {
  hat: (
    <>
      <path d="M4.1 13.4C4.1 3.1 26.7 3.1 26.7 13.4H4.1Z" fill="#F1A19A" strokeWidth="1.23" strokeLinejoin="round" stroke={BROWN} />
      <path d="M2.6 13.4H28.3" strokeWidth="3.6" strokeLinecap="round" stroke={BROWN} />
      <path d="M3.1 13.4H27.8" strokeWidth="1.75" strokeLinecap="round" stroke="#F3B3A6" />
      <circle cx="15.4" cy="3.6" r="2.57" fill="#FFFFFF" strokeWidth="1.23" stroke={BROWN} />
    </>
  ),
  scarf: scarf("#F3CD6A"),
  greenScarf: scarf("#9ACFAE"),
  // 리본(Figma 252:9301)은 꾸미기 화면 칸의 63x34 틀 좌표 그대로 그리고, 머리 소품 틀(31x17)에 맞춰 줄인다
  ribbon: (
    <svg viewBox="0 0 63 34" width={HEAD_ITEM.w} height={HEAD_ITEM.h} overflow="visible">
      <g fill="#D9534A" stroke={BROWN} strokeWidth="2.31" strokeLinecap="round" strokeLinejoin="round">
        <path d="M37.8 16.8L26.25 9.45V24.15L37.8 16.8Z" />
        <path d="M37.8 16.8L49.35 9.45V24.15L37.8 16.8Z" />
        <circle cx="37.8" cy="16.8" r="3.15" />
      </g>
    </svg>
  ),
  beret: (
    <>
      <path d="M4.1 13.4C3.1 7.2 10.3 3.1 17.5 3.6 24.7 4.1 28.8 8.2 26.7 13.4 20.6 11.3 10.3 11.3 4.1 13.4Z" fill="#D9534A" {...stroke} />
      <path d="M17 3.6L17.5 1" fill="none" {...stroke} />
    </>
  ),
  nightcap: (
    <>
      <path d="M5.1 15C9.3 10.3 13.4 5.2 20.6 2.1 21.6 7.3 24.7 11.4 26.7 15H5.1Z" fill="#9CC3DC" {...stroke} />
      <circle cx="20.6" cy="2.6" r="2.06" fill="#FFFFFF" {...stroke} />
      <path d="M4.1 15C11.7 13.3 19.5 13.3 27.8 15" fill="none" {...stroke} />
      <circle cx="13.4" cy="11.4" r="0.82" fill="#FFFFFF" />
      <circle cx="19.5" cy="8.8" r="0.82" fill="#FFFFFF" />
    </>
  ),
  pin: (
    <>
      {[
        [19.5, 4.6],
        [22.1, 6.7],
        [21.1, 9.8],
        [18, 9.8],
        [17, 6.7],
      ].map(([x, y]) => blossom(x as number, y as number))}
      <circle cx="19.5" cy="7.5" r="1.03" fill="#F2C94C" />
    </>
  ),
};

/** 후미 그림(viewBox 156x130)의 배율. 후미 탭 칸에서 높이 FUMI_HEIGHT로 그린 후미를 그림 좌표로 되돌린다 */
const K = FUMI_HEIGHT / 130;
const round = (n: number) => Math.round(n * 10) / 10;
/** 옷 하나의 자리를 후미 그림 좌표로. 칸 안 후미 자리를 빼고 배율로 나눈다 */
function wearBox(item: DecorItem): Box {
  const { fumi, item: box } = DECOR_PLACE[item];
  return { x: round((box.x - fumi.x) / K), y: round((box.y - fumi.y) / K), w: round(box.w / K), h: round(box.h / K) };
}

/**
 * 짧은 후미 그림 위에 겹치는 옷. 후미 그림과 같은 viewBox(156x130)라 후미와 같은 크기로 그리면 머리와 목에 맞는다.
 * 목도리를 먼저, 모자를 나중에 그린다. 긴 후미에는 쓰지 않는다
 */
export function PetWear({ head, neck, className }: { head?: HeadWear | undefined; neck?: NeckWear | undefined; className?: string | undefined }) {
  if (!head && !neck) return null;
  return (
    <svg className={className} viewBox="0 0 156 130" fill="none" aria-hidden="true" data-wear={[head, neck].filter(Boolean).join(" ")}>
      {[neck, head].map((item) => {
        if (!item) return null;
        const b = wearBox(item);
        const { w, h } = DECOR_PLACE[item].item;
        return (
          <svg key={item} x={b.x} y={b.y} width={b.w} height={b.h} viewBox={`0 0 ${w} ${h}`} overflow="visible" data-item={item}>
            {DECOR_ART[item]}
          </svg>
        );
      })}
    </svg>
  );
}
