"use client";

import dynamic from "next/dynamic";

/** 앱 로그인 수단 고르기 창. 앱에서만 열리므로 첫 진입 번들에 넣지 않고 열 때 불러온다 */
export const LazyLoginMethodDialog = dynamic(() => import("./LoginMethodDialog").then((m) => m.LoginMethodDialog), { ssr: false });
