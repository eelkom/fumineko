"use client";

import { useEffect, useState } from "react";
import { checkAppUpdate, RECHECK_AFTER_MS, type UpdateCheck } from "@/platform/appUpdate/checkAppUpdate";
import type { AppUpdateDeps } from "@/platform/appUpdate/deps";

/**
 * 켤 때 한 번, 앞으로 돌아왔는데 마지막 시도에서 1시간이 지났으면 다시 최소 버전을 확인한다.
 * 업데이트가 필요하면 스토어 주소(믿을 수 있는 것만, 없으면 null)를 담아 돌려준다. 읽지 못한 확인은 지금 상태를 바꾸지 않는다
 */
export function useAppUpdate({ app, readPolicy, now = Date.now }: AppUpdateDeps): { storeUrl: string | null } | null {
  const [update, setUpdate] = useState<{ storeUrl: string | null } | null>(null);
  useEffect(() => {
    if (!readPolicy) return;
    let alive = true;
    let lastTry = now();
    const apply = (result: UpdateCheck) => {
      if (!alive || result.kind === "unknown") return;
      setUpdate(result.kind === "update" ? { storeUrl: result.storeUrl } : null);
    };
    void checkAppUpdate(app, readPolicy).then(apply);
    const stop = app.onForeground(() => {
      // 기기 시계를 뒤로 돌렸으면(음수) 다시 확인한다
      const elapsed = now() - lastTry;
      if (elapsed >= 0 && elapsed < RECHECK_AFTER_MS) return;
      lastTry = now();
      void checkAppUpdate(app, readPolicy).then(apply);
    });
    return () => {
      alive = false;
      stop();
    };
  }, [app, readPolicy, now]);
  return update;
}
