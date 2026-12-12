"use client";

import { currentProfile, emptyYard, firstMetOn, type YardScene, type YardState } from "@fumineko/domain";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAppStore } from "@/store/AppStoreProvider";

const MINUTE_MS = 60_000;
const subscribeMinute = (onChange: () => void) => {
  const timer = setInterval(onChange, MINUTE_MS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
};
// 분 단위로 자른 지금 시각. 같은 분 안에서는 같은 값이라 다시 그리지 않는다
const minuteNow = () => Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;

/** 지금 시각(분 단위). 1분마다와 탭이 다시 보일 때 다시 본다. 서버 렌더에서는 0이다 */
export function useMinute(): Date {
  const ms = useSyncExternalStore(subscribeMinute, minuteNow, () => 0);
  return useMemo(() => new Date(ms), [ms]);
}

/**
 * 후미네 마당 화면이 그릴 지금. 화면을 열면 한 번 그날 처음 말을 건넬 차례인지 묻고(greetYard),
 * 그 답은 이 화면이 열려 있는 동안 그대로 둔다. 차례를 묻기 전에는 ready가 거짓이다
 */
export function useYard(): { scene: YardScene; state: YardState; first: boolean; ready: boolean } {
  const greetYard = useAppStore((s) => s.greetYard);
  const profiles = useAppStore((s) => s.profiles);
  const entries = useAppStore((s) => s.entries);
  const segments = useAppStore((s) => s.segments);
  const now = useMinute();
  const [first, setFirst] = useState<boolean | null>(null);
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void greetYard().then(setFirst, () => setFirst(false));
  }, [greetYard]);
  const state = currentProfile(profiles)?.yard ?? emptyYard();
  const firstMet = useMemo(() => firstMetOn(segments), [segments]);
  const scene = useMemo(() => ({ state, now, firstMet, entries }), [state, now, firstMet, entries]);
  return { scene, state, first: first ?? false, ready: first !== null };
}
