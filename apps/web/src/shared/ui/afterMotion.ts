/**
 * 요소 자신에서 돌고 있는 끝이 있는 모션(전환, 애니메이션)이 끝나면 done을 부른다. 없으면 바로 부른다.
 * 닫히는 창이 내려가거나 흐려지는 동안 창을 치우지 않으려고 쓴다. 안쪽 요소의 끝없는 모션(후미 꼬리)은 기다리지 않고,
 * 모션이 중간에 취소돼도 done은 한 번 불린다.
 */
export function afterMotion(el: Element | null, done: () => void) {
  const running = (el?.getAnimations?.() ?? []).filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
  if (running.length === 0) {
    done();
    return;
  }
  void Promise.allSettled(running.map((a) => a.finished)).then(done);
}
