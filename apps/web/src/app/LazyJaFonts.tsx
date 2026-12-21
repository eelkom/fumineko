"use client";

import dynamic from "next/dynamic";

/**
 * 일본어 화면의 레이아웃만 그린다. 클라이언트 컴포넌트 안의 next/dynamic은 그린 페이지의 HTML에만 그 조각의 CSS를 연결해,
 * 일본어 글꼴 선언이 일본어 화면에만 실린다. 서버 컴포넌트에서 import를 나누면 Next.js가 CSS를 레이아웃 전체에 묶는다.
 * 선언과 변수는 이미 HTML에 있으므로 브라우저가 이 조각을 받지 못해도 화면을 오류로 바꾸지 않고 비운다
 */
export const LazyJaFonts = dynamic(() => import("./JaFonts").catch(() => () => null));
