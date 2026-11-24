"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { reportError } from "@/platform/reportError";
import { DB_NAME, openIndexedDbRepository } from "@/platform/storage";
import { createAppStore, type AppState, type AppStore } from "./appStore";
import { startDayWatch } from "./dayWatch";
import { browserDeps } from "./deps";
import styles from "./AppStoreProvider.module.css";

/** Context는 스토어를 넘기는 데만 쓴다(ADR 0006). 값은 각 컴포넌트가 셀렉터로 골라 읽는다 */
const StoreContext = createContext<AppStore | null>(null);

export function useAppStore<T>(selector: (state: AppState) => T): T {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useAppStore는 AppStoreProvider 안에서만 쓴다");
  return useStore(store, selector);
}

type Phase = "opening" | "open" | "blocked" | "failed";

/**
 * 웹 앱의 저장소와 스토어를 연다. 테스트와 Storybook은 store를 넣어 메모리 저장소로 돌린다.
 * 저장소를 다 읽기 전에는 스켈레톤만 그리고, 다 읽으면 children을 그린다.
 */
export function AppStoreProvider({ children, store: injected }: { children: ReactNode; store?: AppStore }) {
  const [store, setStore] = useState<AppStore | null>(injected ?? null);
  const [phase, setPhase] = useState<Phase>(injected ? "open" : "opening");

  useEffect(() => {
    if (injected) {
      void injected.getState().init();
      return;
    }
    let cancelled = false;
    let cleanup = () => {};
    openIndexedDbRepository(DB_NAME, { onBlocking: () => setPhase("blocked") })
      .then((repo) => {
        if (cancelled) return repo.close();
        const next = createAppStore(repo, browserDeps);
        const stopDay = startDayWatch(next);
        cleanup = () => {
          stopDay();
          next.getState().dispose();
          repo.close();
        };
        setStore(next);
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
  }, [injected]);

  if (phase === "blocked") return <Notice messageKey="updateReady" />;
  if (phase === "failed") return <Notice messageKey="failed" />;
  if (!store) return <Skeleton />;
  return (
    <StoreContext.Provider value={store}>
      <ReadyGate>{children}</ReadyGate>
    </StoreContext.Provider>
  );
}

function ReadyGate({ children }: { children: ReactNode }) {
  const status = useAppStore((s) => s.status);
  if (status === "failed") return <Notice messageKey="failed" />;
  if (status === "loading") return <Skeleton />;
  return children;
}

function Notice({ messageKey }: { messageKey: "failed" | "updateReady" }) {
  const t = useTranslations("app");
  return (
    <p className={styles.notice} role="alert">
      {t(messageKey)}
    </p>
  );
}

/** 저장소를 읽는 동안. 날짜도 계산하지 않고 자리만 잡는다 */
function Skeleton() {
  const t = useTranslations("app");
  return (
    <div className={styles.skeleton} aria-busy="true">
      <span className={styles.srOnly}>{t("loading")}</span>
      <i className={styles.lineWide} />
      <i className={styles.stage} />
      <i className={styles.line} />
      <i className={styles.block} />
    </div>
  );
}
