"use client";

import { useLocale, useTranslations } from "next-intl";
import { signFontSize } from "@/entities/pet/HomeMark";
import styles from "./Paywall.module.css";

/** 혜택 카드 그림 크기. 큰 카드와 작은 카드(Figma 252:5349, 252:5801) */
export const WIDE_ART = { width: 327, height: 128 };
export const SMALL_ART = { width: 157, height: 108 };
/** 대표 무대 그림 크기(Figma 252:6680) */
export const HERO_ART = { width: 327, height: 324 };

/** 그림 속 글 한 줄. x는 왼쪽 끝(center면 가운데), y는 글 가운데 높이이고 단위는 그림 px이다 */
interface ArtLine {
  text: string;
  x: number;
  y: number;
  size: number;
  look: "name" | "sub" | "hand" | "day" | "brand";
  center?: boolean;
}

/** 꾸미기 칸의 글 왼쪽 끝과 이름 높이. 이름 아래 6.8에 계절이 온다 */
const ITEMS = [
  ["hat", "winter", 16.3, 8.5],
  ["scarf", "winter", 94.2, 8.5],
  ["greenScarf", "winter", 172.1, 8.5],
  ["beret", "autumn", 250, 8.5],
  ["nightcap", "always", 16.3, 74.1],
  ["pin", "spring", 94.2, 74.1],
  ["ribbon", "always", 172.1, 74.1],
] as const;
const CUTS = [
  ["great", 43, 12.7],
  ["play", 109.5, 12.7],
  ["goodNight", 43, 64.7],
  ["love", 109.5, 64.7],
] as const;
/** 위젯 그림의 한 주. 우표 그림과 짝이 맞는 고정 예시다(2026년 12월 2일 수요일부터 8일 화요일) */
const WEEK_FROM = 2;
const WEEK_DAYS = 7;
/** 첫 요일 칸의 가운데와 칸 사이 거리 */
const WEEK_X = 23.4;
const WEEK_STEP = 18.37;
/** 글자 가운데에서 기준선까지의 거리(글자 크기에 대한 비율) */
const BASELINE = 0.35;

/** 글자를 얹는 그림. 나머지 그림은 글자가 없다 */
const TEXT_ART = ["hero", "sky", "decorate", "seasonal", "emoticons", "widgets", "card"] as const;
type TextArtId = (typeof TEXT_ART)[number];
export const hasArtText = (id: string): id is TextArtId => TEXT_ART.some((art) => art === id);

function useArtLines(): Record<TextArtId, () => ArtLine[]> {
  const t = useTranslations();
  const locale = useLocale();
  return {
    // 맨 왼쪽 집의 간판
    hero: () => [{ text: t("yard.stage.home"), x: 25.75, y: 149, size: signFontSize(locale), look: "hand", center: true }],
    sky: () => [{ text: t("yard.stage.doze"), x: 141.2, y: 81.8, size: 3.26, look: "hand", center: true }],
    decorate: () =>
      ITEMS.flatMap(([item, season, x, y]): ArtLine[] => [
        { text: t(`yard.decorate.items.${item}`), x, y, size: 5.33, look: "name" },
        { text: t(`dangol.paywall.art.${season}`), x, y: y + 6.9, size: 4.51, look: "sub" },
      ]),
    seasonal: () => [{ text: t("yard.gift.keep"), x: 8.4, y: 89.8, size: 4.62, look: "sub" }],
    emoticons: () => CUTS.map(([cut, x, y]) => ({ text: t(`yard.emoticons.cuts.${cut}`), x, y, size: 6.39, look: "hand", center: true })),
    widgets: () => {
      const weekday = new Intl.DateTimeFormat(locale, { weekday: "narrow", timeZone: "UTC" });
      return [
        { text: t("widget.weekTitle"), x: 14.2, y: 30, size: 5.81, look: "name" },
        { text: t("widget.weekSent", { count: 5 }), x: 14.2, y: 38, size: 4.65, look: "sub" },
        ...Array.from({ length: WEEK_DAYS }, (_, i): ArtLine[] => {
          const x = WEEK_X + WEEK_STEP * i;
          const day = WEEK_FROM + i;
          return [
            { text: weekday.format(new Date(Date.UTC(2026, 11, day))), x, y: 49.9, size: 4.26, look: "sub", center: true },
            { text: String(day), x, y: 57.6, size: 6.59, look: i === WEEK_DAYS - 1 ? "name" : "day", center: true },
          ];
        }).flat(),
      ];
    },
    card: () => [
      { text: t("meta.name"), x: 104.5, y: 17, size: 1.46, look: "brand", center: true },
      { text: t("note.postOffice"), x: 54.7, y: 63, size: 1.67, look: "brand", center: true },
      { text: "2026.12.11", x: 54.7, y: 65.8, size: 2.08, look: "brand", center: true },
      ...t("dangol.paywall.art.cardLine")
        .split("\n")
        .map((text, i): ArtLine => ({ text, x: 78.9, y: 76.2 + 6 * i, size: 4.58, look: "hand", center: true })),
      { text: t("yard.title"), x: 45.2, y: 96, size: 3.33, look: "hand" },
      { text: t("meta.name"), x: 45.2, y: 99.6, size: 2.08, look: "sub" },
    ],
  };
}

/** 대표 무대와 혜택 그림 속 글자. 그림에는 글자를 굽지 않고 Figma 252:5194와 같은 자리에 고른 언어로 얹는다. 그림 설명과 카드 제목이 따로 있어 읽어 주지 않는다 */
export function BenefitArtText({ id, art }: { id: TextArtId; art: { width: number; height: number } }) {
  const lines = useArtLines()[id]();
  return (
    <svg className={styles.artText} viewBox={`0 0 ${art.width} ${art.height}`} aria-hidden="true">
      {lines.map(({ text, x, y, size, look, center }, i) => (
        <text key={i} x={x.toFixed(1)} y={(y + size * BASELINE).toFixed(2)} fontSize={size} textAnchor={center ? "middle" : undefined} data-look={look}>
          {text}
        </text>
      ))}
    </svg>
  );
}
