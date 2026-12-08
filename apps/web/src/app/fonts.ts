import { Gaegu, Inter_Tight, Klee_One, Noto_Sans_JP, Noto_Sans_KR } from "next/font/google";

/**
 * 글꼴은 빌드 때 받아 사이트에서 내준다(실행 중 Google 요청이 없다). CSS 변수 이름은 디자인 토큰이 글꼴 이름 앞에 쓰는 이름과 같다.
 * 한글과 일본어 글꼴은 무거워 미리 받지 않는다. 글자 범위(unicode-range) 조각으로 나뉘어 쓰인 글자의 조각만 받는다.
 * 일본어 글꼴은 쪽지 카드를 일본어로 그릴 때 쓴다.
 */
export const notoSansKr = Noto_Sans_KR({ preload: false, display: "swap", variable: "--font-noto-sans-kr" });
export const notoSansJp = Noto_Sans_JP({ preload: false, display: "swap", weight: ["400", "700"], variable: "--font-noto-sans-jp" });
export const interTight = Inter_Tight({ subsets: ["latin"], display: "swap", variable: "--font-inter-tight" });

/** 후미의 말(답장, 서명, 말풍선)에 쓰는 손글씨. 한국어와 영어는 개구, 일본어는 클레 원(둘 다 SIL OFL 1.1). 무대 우체통의 POST 글씨는 언어와 상관없이 개구다. 쓰일 때만 받는다 */
export const gaegu = Gaegu({ weight: ["400", "700"], preload: false, display: "swap", variable: "--font-gaegu" });
export const kleeOne = Klee_One({ weight: ["400", "600"], preload: false, display: "swap", variable: "--font-klee-one" });

export const fontVariables = `${notoSansKr.variable} ${notoSansJp.variable} ${interTight.variable} ${gaegu.variable} ${kleeOne.variable}`;
