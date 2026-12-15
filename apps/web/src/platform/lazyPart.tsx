"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { reportError } from "./reportError";

/**
 * 누르지 않아도 저절로 오는 조각을 늦게 불러온다. 받지 못하면(연결 끊김, 배포 직후) 화면 전체가 오류 화면이 되지 않게
 * 오류를 알리고 그 자리만 비운다. 다음에 앱을 열면 다시 받는다
 */
export function lazyPart<P extends object>(load: () => Promise<ComponentType<P>>) {
  return dynamic<P>(
    () =>
      load().catch((error: unknown): ComponentType<P> => {
        reportError(error instanceof Error ? error : new Error(String(error)));
        return () => null;
      }),
    { ssr: false },
  );
}
