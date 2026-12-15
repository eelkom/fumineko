"use client";

import { useEffect, useState } from "react";

/**
 * 잠깐 세는 수. 부를 때마다 하나 늘고, 마지막으로 부른 뒤 ms가 지나면 0으로 돌아간다.
 * 누른 뒤 잠깐 웃기, 대답하기, 골골처럼 이어 부르면 처음부터 다시 재는 동작에 쓴다
 */
export function useBriefCount(ms: number): [count: number, bump: () => void] {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count === 0) return;
    const timer = setTimeout(() => setCount(0), ms);
    return () => clearTimeout(timer);
  }, [count, ms]);
  return [count, () => setCount((n) => n + 1)];
}
