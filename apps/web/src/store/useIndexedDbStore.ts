import { useEffect, useState } from "react";
import { analytics } from "@/platform/analytics";
import { reportError } from "@/platform/reportError";
import { createAppStore, type AppStore } from "./appStore";
import { startDayWatch } from "./dayWatch";
import { browserDeps } from "./deps";
import { createSyncController, type SyncController } from "./syncController";

export type StorePhase = "opening" | "open" | "blocked" | "failed";

/**
 * 브라우저의 IndexedDB 저장소를 열고 스토어를 만든다. 자정 감시와 계정 동기화를 켜고, 화면이 사라지면 모두 닫는다.
 * React StrictMode가 효과를 두 번 돌려도 먼저 연 저장소는 닫힌다.
 */
export function useIndexedDbStore(): { store: AppStore | null; sync: SyncController | null; phase: StorePhase } {
  const [store, setStore] = useState<AppStore | null>(null);
  const [sync, setSync] = useState<SyncController | null>(null);
  const [phase, setPhase] = useState<StorePhase>("opening");

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    // 저장소와 기록 검증(zod)은 첫 진입 JS 예산 밖에서 불러온다. 화면은 그동안 불러오는 중을 보인다
    import("@/platform/storage/indexedDb")
      .then(({ DB_NAME, openIndexedDbRepository }) => openIndexedDbRepository(DB_NAME, { onBlocking: () => setPhase("blocked") }))
      .then((repo) => {
        if (cancelled) return repo.close();
        const next = createAppStore(repo, browserDeps, analytics);
        const stopDay = startDayWatch(next);
        const controller = createSyncController({ store: next, repo, now: browserDeps.now, analytics });
        cleanup = () => {
          stopDay();
          controller.getState().dispose();
          next.getState().dispose();
          repo.close();
        };
        setStore(next);
        setSync(controller);
        setPhase("open");
        void next.getState().init();
      })
      .catch((error: unknown) => {
        reportError(error instanceof Error ? error : new Error(String(error)));
        if (!cancelled) setPhase("failed");
      });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  return { store, sync, phase };
}
