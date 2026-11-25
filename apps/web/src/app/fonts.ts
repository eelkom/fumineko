import { Inter_Tight, Noto_Sans_KR } from "next/font/google";

/**
 * 글꼴은 빌드 때 받아 사이트에서 내준다(실행 중 Google 요청이 없다). CSS 변수 이름은 디자인 토큰이 글꼴 이름 앞에 쓰는 이름과 같다.
 * 한글 글꼴은 무거워 미리 받지 않는다. 글자 범위(unicode-range) 조각으로 나뉘어 화면에 쓰인 글자의 조각만 받는다.
 */
export const notoSansKr = Noto_Sans_KR({ preload: false, display: "swap", variable: "--font-noto-sans-kr" });
export const interTight = Inter_Tight({ subsets: ["latin"], display: "swap", variable: "--font-inter-tight" });

export const fontVariables = `${notoSansKr.variable} ${interTight.variable}`;
