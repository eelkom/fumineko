"use client";

import dynamic from "next/dynamic";

/** 첫 답장 뒤 단골 카드. 평생 한 번 오므로 오늘 화면 첫 번들에 넣지 않고 올 때 불러온다 */
export const LazyDangolNudge = dynamic(() => import("./DangolNudge").then((m) => m.DangolNudge), { ssr: false });
