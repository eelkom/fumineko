"use client";

import dynamic from "next/dynamic";

/** 로그인 직후 앱 안내. 한 번만 오므로 첫 진입 번들에 넣지 않고 올 때 불러온다 */
export const LazyAppNoticeSheet = dynamic(() => import("./AppNoticeSheet").then((m) => m.AppNoticeSheet), { ssr: false });
