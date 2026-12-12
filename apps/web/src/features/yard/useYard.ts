"use client";

import { currentProfile, emptyYard, firstMetOn, type YardScene } from "@fumineko/domain";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useAppStore } from "@/store/AppStoreProvider";

const MINUTE_MS = 60_000;
/** 마당을 아직 연 적이 없을 때의 상태. 그릴 때마다 새로 만들지 않아 화면 값이 다시 계산되지 않는다 */
const EMPTY_YARD = emptyYard();
/** 분이 바뀌는 순간마다(첫 번은 다음 분 경계까지 기다린 뒤 1분마다)와 탭이 다시 보일 때 알린다 */
const subscribeMinute = (onChange: () => void) => {
  let timer: ReturnType<typeof setInterval> | undefined;
  const start = setTimeout(() => {
    onChange();
    timer = setInterval(onChange, MINUTE_MS);
  }, MINUTE_MS - (Date.now() % MINUTE_MS));
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearTimeout(start);
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
};
// 분 단위로 자른 지금 시각. 같은 분 안에서는 같은 값이라 다시 그리지 않는다
const minuteNow = () => Math.floor(Date.now() / MINUTE_MS) * MINUTE_MS;

/** 지금 시각(분 단위). 분이 바뀔 때와 탭이 다시 보일 때 다시 본다. 서버 렌더에서는 0이다 */
function useMinute(): Date {
  const ms = useSyncExternalStore(subscribeMinute, minuteNow, () => 0);
  return useMemo(() => new Date(ms), [ms]);
}

/**
 * 후미네 마당 화면이 그릴 지금. 화면을 열면 한 번 그날 처음 말을 건넬 차례인지 묻고(greetYard),
 * 그 답은 이 화면이 열려 있는 동안 그대로 둔다. 차례를 묻기 전에는 ready가 거짓이다
 */
export function useYard(): { scene: YardScene; first: boolean; ready: boolean } {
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
  const state = currentProfile(profiles)?.yard ?? EMPTY_YARD;
  const firstMet = useMemo(() => firstMetOn(segments), [segments]);
  const scene = useMemo(() => ({ state, now, firstMet, entries }), [state, now, firstMet, entries]);
  return { scene, first: first ?? false, ready: first !== null };
}
