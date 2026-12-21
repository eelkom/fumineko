import { Hachi_Maru_Pop, Noto_Sans_JP } from "next/font/google";

/**
 * 일본어 화면에서만 쓰는 글꼴. 선언(@font-face)만 gzip 약 97KB라 한국어와 영어 화면이 받지 않게 fonts.ts와 나눈다.
 * 이 파일을 서버 컴포넌트나 레이아웃에서 바로 가져오면 모든 언어가 선언을 받으므로 `JaFonts`만 가져온다(`pnpm --filter @fumineko/web fonts`가 막는다).
 */
const notoSansJp = Noto_Sans_JP({ preload: false, display: "swap", weight: ["400", "700"] });

/** 후미의 말에 쓰는 일본어 손글씨. 둥근 손글씨(마루모지)인 하치마루 팝(SIL OFL 1.1). 굵기가 하나라 굵게 쓰는 곳은 브라우저가 굵힌다. display를 고른 이유는 fonts.ts의 개구와 같다 */
const hachiMaruPop = Hachi_Maru_Pop({ weight: "400", preload: false, display: "block" });

/**
 * 디자인 토큰이 쓰는 이름으로 두 글꼴을 다는 CSS. 다른 글꼴처럼 `<html>`의 클래스로 달려면 레이아웃이 이 파일을 가져와야 해서 `<style>`로 단다
 */
export const JA_FONT_VARIABLES = `:root{--font-noto-sans-jp:${notoSansJp.style.fontFamily};--font-hachi-maru-pop:${hachiMaruPop.style.fontFamily}}`;
