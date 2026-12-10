"use client";

import { useState, type ReactNode } from "react";
import { LazyLanguageSheet } from "./LazyLanguageSheet";

/** 언어 시트를 여는 함수와 그릴 시트. 설정의 언어 행이 연다 */
export function useLanguageSheet(): { open: () => void; sheet: ReactNode } {
  const [shown, setShown] = useState(false);
  return { open: () => setShown(true), sheet: shown ? <LazyLanguageSheet onClose={() => setShown(false)} /> : null };
}
