"use client";

import dynamic from "next/dynamic";

/** 언어 시트. 첫 진입 번들에 넣지 않고 열 때 불러온다 */
export const LazyLanguageSheet = dynamic(() => import("./LanguageSheet"), { ssr: false });
