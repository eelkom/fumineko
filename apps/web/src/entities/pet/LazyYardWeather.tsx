"use client";

import { lazyPart } from "@/platform/lazyPart";

/** 마당 날씨. 단골이 마당 테마를 골랐을 때만 내리므로 첫 번들에 넣지 않고 올 때 불러온다 */
export const LazyYardWeather = lazyPart(() => import("./YardWeather").then((m) => m.YardWeather));
