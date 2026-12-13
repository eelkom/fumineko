"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { billing } from "@/platform/billing/service";
import type { DangolStatus } from "@/platform/billing/types";

/** 다음 결제로 이어지는 구독(연간, 월간) 단골인가. 평생과 무료는 아니다 */
export const isSubscription = (status: DangolStatus | null): boolean => status?.active === true && (status.plan === "yearly" || status.plan === "monthly");

/**
 * 지금 단골 상태. 처음에는 null(아직 모름)이고, 스토어에 물은 뒤와 상태가 바뀔 때마다(체험 끝, 해지, 갱신) 새 값이 된다.
 * apply는 결제나 복원이 돌려준 상태를 바로 반영하고, refresh는 스토어에 다시 묻는다. 화면이 닫힌 뒤에 온 답은 버린다
 */
export function useDangolStatus() {
  const [status, setStatus] = useState<DangolStatus | null>(null);
  const alive = useRef(true);
  const apply = useCallback((next: DangolStatus) => {
    if (alive.current) setStatus(next);
  }, []);
  const refresh = useCallback(() => {
    void billing.status().then(apply);
  }, [apply]);
  useEffect(() => {
    alive.current = true;
    // 처음 물은 답보다 상태 바뀜 알림이 먼저 오면 그 알림이 더 새것이다
    let heard = false;
    const stop = billing.subscribe((next) => {
      heard = true;
      apply(next);
    });
    void billing.status().then((next) => {
      if (!heard) apply(next);
    });
    return () => {
      alive.current = false;
      stop();
    };
  }, [apply]);
  return { status, apply, refresh };
}
