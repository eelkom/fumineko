"use client";

import dynamic from "next/dynamic";

/** 단골은 앱에서 열려요 시트. 단골 입구를 누를 때만 열리므로 첫 진입 번들에 넣지 않고 열 때 불러온다 */
export const LazyDangolSheet = dynamic(() => import("./DangolSheet").then((m) => m.DangolSheet), { ssr: false });
