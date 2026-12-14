import { Gaegu, Hachi_Maru_Pop, Inter_Tight, Noto_Sans_JP, Noto_Sans_KR } from "next/font/google";

/**
 * 글꼴은 빌드 때 받아 사이트에서 내준다(실행 중 Google 요청이 없다). CSS 변수 이름은 디자인 토큰이 글꼴 이름 앞에 쓰는 이름과 같다.
 * 한글과 일본어 글꼴은 무거워 미리 받지 않는다. 글자 범위(unicode-range) 조각으로 나뉘어 쓰인 글자의 조각만 받는다.
 * 일본어 글꼴은 쪽지 카드를 일본어로 그릴 때 쓴다.
 */
export const notoSansKr = Noto_Sans_KR({ preload: false, display: "swap", variable: "--font-noto-sans-kr" });
export const notoSansJp = Noto_Sans_JP({ preload: false, display: "swap", weight: ["400", "700"], variable: "--font-noto-sans-jp" });
export const interTight = Inter_Tight({ subsets: ["latin"], display: "swap", variable: "--font-inter-tight" });

/**
 * 후미의 말(답장, 서명, 말풍선)에 쓰는 손글씨. 한국어와 영어는 개구, 일본어는 둥근 손글씨(마루모지)인 하치마루 팝(둘 다 SIL OFL 1.1). 하치마루 팝은 굵기가 하나라 굵게 쓰는 곳은 브라우저가 굵힌다. 무대 우체통의 POST 글씨는 언어와 상관없이 개구다. 쓰일 때만 받는다.
 * 쓰는 글자가 화면을 그린 뒤에야 정해져 받기도 그때 시작된다. 고딕으로 먼저 보였다가 손글씨로 바뀌면 모양이 크게 달라 깜빡임이 눈에 띄므로,
 * 글꼴이 올 때까지(브라우저 기본 최대 3초) 글자를 비워 두었다가 손글씨로 바로 보인다(block). 그보다 늦으면 대체 글꼴로 보였다가 바뀐다.
 */
export const gaegu = Gaegu({ weight: ["400", "700"], preload: false, display: "block", variable: "--font-gaegu" });
export const hachiMaruPop = Hachi_Maru_Pop({ weight: "400", preload: false, display: "block", variable: "--font-hachi-maru-pop" });

export const fontVariables = `${notoSansKr.variable} ${notoSansJp.variable} ${interTight.variable} ${gaegu.variable} ${hachiMaruPop.variable}`;
