"use client";

import dynamic from "next/dynamic";

/** 그날 시트는 날을 누를 때 불러 첫 진입 번들에 넣지 않는다 */
export const LazyDaySheet = dynamic(() => import("./DaySheet"), { ssr: false });
