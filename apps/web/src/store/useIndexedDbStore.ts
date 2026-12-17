import type { Handoff } from "@fumineko/domain";
import { useEffect, useState } from "react";
import { analytics } from "@/platform/analytics";
import { billing } from "@/platform/billing/service";
import { currentLanding, readChannel, type Utm } from "@/platform/analytics/utm";
import { recall, remember } from "@/platform/deviceMemory";
import { reportError } from "@/platform/reportError";
import { clearHandoffHash, currentKeepSafeWay, readHandoffText } from "@/shared/keepSafe/keepSafe";
import { createAppStore, type AppStore } from "./appStore";
import { startDayWatch } from "./dayWatch";
import { browserDeps } from "./deps";
import { createSyncController, type SyncController } from "./syncController";

let arrival: { inApp: boolean; linked: boolean; handoff: Promise<Handoff | null>; utm: Utm } | null = null;

/**
 * 이 탭을 어떻게 열었나. 이어받기 링크로 왔으면 주소의 # 뒤 봉투를 읽는다(봉투는 이 기기 저장소에만 쓴다).
 * 페이지마다 한 번 읽고 기억한다(StrictMode가 효과를 두 번 돌려도 같은 봉투를 쓰게). 봉투 읽기(zod 검증)는 봉투가 있을 때만 늦게 불러오고,
 * 읽지 못해도 앱은 연다.
 */
function readArrival() {
  if (arrival) return arrival;
  const text = readHandoffText();
  const handoff =
    text === null
      ? Promise.resolve(null)
      : import("@/shared/keepSafe/readHandoff")
          .then(({ decodeHandoff }) => decodeHandoff(text))
          .catch((error: unknown) => {
            reportError(error instanceof Error ? error : new Error(String(error)));
            return null;
          });
  arrival = { inApp: currentKeepSafeWay() === "inApp", linked: text !== null, handoff, utm: readChannel(currentLanding()) };
  return arrival;
}

/** 저장소를 연 뒤에야 주소의 봉투를 지운다(열지 못하면 새로 고쳐 다시 받을 수 있게). 다시 붙은 스토어가 봉투를 또 받지 않게 비운다 */
function consumeArrival() {
  clearHandoffHash();
  if (arrival) arrival = { inApp: arrival.inApp, linked: false, handoff: Promise.resolve(null), utm: arrival.utm };
}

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
    const { inApp, linked, handoff, utm } = readArrival();
    // 저장소와 기록 검증(zod)은 첫 진입 JS 예산 밖에서 불러온다. 화면은 그동안 불러오는 중을 보인다
    import("@/platform/storage/indexedDb")
      .then(({ DB_NAME, openIndexedDbRepository }) => Promise.all([openIndexedDbRepository(DB_NAME, { onBlocking: () => setPhase("blocked") }), handoff]))
      .then(([repo, received]) => {
        if (cancelled) return repo.close();
        const next = createAppStore(repo, browserDeps, analytics, { inApp, linked, handoff: received, utm }, { visitMemory: { recall, remember } });
        const stopDay = startDayWatch(next);
        const controller = createSyncController({ store: next, repo, now: browserDeps.now, analytics, onUser: (id, purchases) => void billing.identify(id, purchases) });
        cleanup = () => {
          stopDay();
          controller.getState().dispose();
          next.getState().dispose();
          repo.close();
        };
        setStore(next);
        setSync(controller);
        setPhase("open");
        void next
          .getState()
          .init()
          .then(() => {
            if (next.getState().status === "ready") consumeArrival();
          });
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
