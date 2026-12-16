import { useLocale } from "next-intl";
import { POSTBOX_EAR } from "./alleyArt";

/** 간판 글은 손글씨다. 글꼴은 style로 준다(SVG 속성 안의 CSS 변수는 브라우저마다 다르게 읽는다) */
const SIGN_FONT = { fontFamily: "var(--font-family-hand)" } as const;

/** 간판 글자 크기. 일본어 손글씨는 글자가 넓어 간판 칸에 들게 줄인다. 결제 화면 대표 그림의 간판도 이 크기다 */
export const signFontSize = (locale: string) => (locale === "ja" ? 5.5 : 7.5);

/** 맨 왼쪽 집(후미네) 지붕의 고양이 귀와 문패(Figma 252:4133). 골목 그림과 같은 선, 귀 안은 우체통 귀와 같은 분홍 */
export function HomeMark({ label }: { label: string }) {
  const size = signFontSize(useLocale());
  return (
    <g transform="translate(7 103)">
      <path d="M5 19L6.6 7.4C6.9 6 7.6 5.6 8.8 6.4L15 11.5M35 19L33.4 7.4C33.1 6 32.4 5.6 31.2 6.4L25 11.5" fill="var(--color-stage)" stroke="var(--color-brown)" strokeWidth="2.1" strokeLinejoin="round" />
      <path d="M7.6 15.6L8.4 10 12.2 12.8ZM32.4 15.6L31.6 10 27.8 12.8Z" fill={POSTBOX_EAR} stroke="var(--color-brown)" strokeWidth="1.4" strokeLinejoin="round" />
      <rect x="6.5" y="48" width="27" height="11" rx="1.5" fill="var(--color-stage)" stroke="var(--color-brown)" strokeWidth="1.4" />
      <text x="20" y="56" textAnchor="middle" style={SIGN_FONT} fontSize={size} fontWeight="700" fill="var(--color-brown)">
        {label}
      </text>
    </g>
  );
}
