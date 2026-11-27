"use client";

import dynamic from "next/dynamic";

/** 홈 화면 안내 시트. 첫 진입 번들에 넣지 않고 열 때 불러온다 */
export const loadHomeScreenSheet = () => import("./HomeScreenSheet");
export const LazyHomeScreenSheet = dynamic(loadHomeScreenSheet, { ssr: false });
