/** 허리 길이가 새 목표로 튀어 오르듯 자라는 스프링. 프레임마다 부르고, done이면 멈춘다. */
export const SPRING = { stiffness: 200, damping: 15, maxDt: 0.033 } as const;

export interface SpringState {
  pos: number;
  vel: number;
}

export function springStep(s: SpringState, target: number, dtSec: number): SpringState & { done: boolean } {
  const dt = Math.min(SPRING.maxDt, Math.max(0, dtSec));
  const vel = s.vel + (SPRING.stiffness * (target - s.pos) - SPRING.damping * s.vel) * dt;
  const pos = s.pos + vel * dt;
  const done = Math.abs(target - pos) < 0.2 && Math.abs(vel) < 0.5;
  return done ? { pos: target, vel: 0, done } : { pos, vel, done };
}
