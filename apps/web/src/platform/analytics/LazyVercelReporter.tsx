"use client";

import dynamic from "next/dynamic";

/** 첫 진입 JS를 줄이려고 별도 청크로, 서버 렌더 없이 받는다 */
export const LazyVercelReporter = dynamic(() => import("./VercelReporter"), { ssr: false });
