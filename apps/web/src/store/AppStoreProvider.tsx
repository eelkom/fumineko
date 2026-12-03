"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useStore } from "zustand";
import type { AppState, AppStore } from "./appStore";
import type { SyncController, SyncViewState } from "./syncController";
import { useIndexedDbStore, type StorePhase } from "./useIndexedDbStore";
import styles from "./AppStoreProvider.module.css";

/** Context는 스토어를 넘기는 데만 쓴다(ADR 0006). 값은 각 컴포넌트가 셀렉터로 골라 읽는다 */
const StoreContext = createContext<AppStore | null>(null);

/** 계정 동기화 상태. 테스트와 Storybook처럼 저장소를 넣은 경우에는 없다 */
const SyncContext = createContext<SyncController | null>(null);

/** 동기화가 없을 때 대신 구독하는 빈 스토어. 훅을 조건 없이 부르기 위해 둔다 */
const NO_SYNC = { getState: () => null, getInitialState: () => null, subscribe: () => () => {} } as const;

/** 로그인과 동기화 상태를 고른다. 동기화가 없는 곳(넣은 저장소)에서는 null */
export function useSync<T>(selector: (state: SyncViewState) => T): T | null {
  const sync = useContext(SyncContext);
  return useStore(sync ?? NO_SYNC, (s) => (s ? selector(s) : null));
}

/** 이 웹 앱에서 로그인을 쓸 수 있는가(설정이 있고 동기화가 붙어 있다) */
export const useCanLogin = (): boolean => useSync((s) => s.status !== "unavailable") ?? false;
/** 로그인했는가 */
export const useSignedIn = (): boolean => useSync((s) => s.signedIn) ?? false;

export function useAppStore<T>(selector: (state: AppState) => T): T {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useAppStore는 AppStoreProvider 안에서만 쓴다");
  return useStore(store, selector);
}

/**
 * 웹 앱의 스토어를 화면에 넘긴다. 테스트와 Storybook은 store를 넣어 메모리 저장소로 돌리고,
 * 넣지 않으면 브라우저 IndexedDB를 연다. 저장소를 다 읽기 전에는 스켈레톤만 그린다.
 */
export function AppStoreProvider({ children, store, sync = null }: { children: ReactNode; store?: AppStore; sync?: SyncController | null }) {
  return store ? (
    <InjectedStore store={store} sync={sync}>
      {children}
    </InjectedStore>
  ) : (
    <IndexedDbStore>{children}</IndexedDbStore>
  );
}

/** 테스트와 Storybook. 동기화는 넣었을 때만 있다 */
function InjectedStore({ store, sync, children }: { store: AppStore; sync: SyncController | null; children: ReactNode }) {
  useEffect(() => {
    void store.getState().init();
  }, [store]);
  return (
    <SyncContext.Provider value={sync}>
      <StoreGate store={store} phase="open">
        {children}
      </StoreGate>
    </SyncContext.Provider>
  );
}

function IndexedDbStore({ children }: { children: ReactNode }) {
  const { store, sync, phase } = useIndexedDbStore();
  return (
    <SyncContext.Provider value={sync}>
      <StoreGate store={store} phase={phase}>
        {children}
      </StoreGate>
    </SyncContext.Provider>
  );
}

/** 열기 단계와 읽기 상태에 따라 안내·스켈레톤·화면 중 하나를 그린다 */
function StoreGate({ store, phase, children }: { store: AppStore | null; phase: StorePhase; children: ReactNode }) {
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

/**
 * 저장소를 열지 못했거나 새 버전에 저장소를 내줘야 할 때. 다시 시도는 새로고침 하나로 한다.
 * 새로고침은 저장소를 처음부터 다시 열고(배포 뒤 저장소 코드 조각을 받지 못한 경우도 함께 풀린다) 기록을 지우거나 새로 쓰지 않는다.
 */
function Notice({ messageKey }: { messageKey: "failed" | "updateReady" }) {
  const t = useTranslations("app");
  return (
    <div className={styles.notice} role="alert">
      <p>{t(messageKey)}</p>
      <button type="button" onClick={() => location.reload()}>
        {t("reload")}
      </button>
    </div>
  );
}

/**
 * 저장소를 읽는 동안. 날짜도 계산하지 않고 자리만 잡는다.
 * 서버가 그리는 화면도 이것이라, 자바스크립트 없이 읽는 검색 크롤러를 위해 서비스 이름과 한 줄 소개를 함께 둔다.
 * 화면 제목(h1)은 화면이 맡으므로 제목으로 두지 않고, 화면이 그려지면 사라진다.
 */
function Skeleton() {
  const t = useTranslations("app");
  const meta = useTranslations("meta");
  return (
    <div className={styles.skeleton} aria-busy="true">
      <p className={styles.srOnly}>{meta("name")}</p>
      <p className={styles.srOnly}>{meta("description")}</p>
      <span className={styles.srOnly}>{t("loading")}</span>
      <i className={styles.lineWide} />
      <i className={styles.stage} />
      <i className={styles.line} />
      <i className={styles.block} />
    </div>
  );
}
