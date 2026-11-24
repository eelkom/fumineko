import type { AppStore } from "./appStore";

/**
 * 오늘 날짜를 지킨다. 다음 자정에 맞춘 타이머와, 탭이 다시 보일 때(잠자기·다른 탭에서 돌아옴) 다시 계산한다.
 * 타이머만 믿지 않는 이유는 백그라운드 탭에서 타이머가 늦거나 멈추기 때문이다.
 */
export function startDayWatch(store: AppStore, now: () => Date = () => new Date()): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    const t = now();
    const next = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1, 0, 0, 1);
    timer = setTimeout(tick, next.getTime() - t.getTime());
  };
  const tick = () => {
    store.getState().refreshToday();
    clearTimeout(timer);
    schedule();
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") tick();
  };
  document.addEventListener("visibilitychange", onVisible);
  schedule();
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
