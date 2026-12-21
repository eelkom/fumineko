"use client";

import { JA_FONT_VARIABLES } from "./fontsJa";

/** 일본어 글꼴의 CSS 변수를 문서에 단다. React가 `<head>`로 올려 첫 화면을 그리기 전에 적용된다 */
export default function JaFonts() {
  return (
    <style href="ja-fonts" precedence="default">
      {JA_FONT_VARIABLES}
    </style>
  );
}
