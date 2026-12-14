import { HEAD_WEAR, NECK_WEAR, YARD_THEMES } from "./constants";
import type { YardState } from "./schema";

export type HeadWear = (typeof HEAD_WEAR)[number];
export type NeckWear = (typeof NECK_WEAR)[number];
export type YardTheme = (typeof YARD_THEMES)[number];
/** 꾸미기 자리와 자리마다 고른 것. 머리와 목은 짧은 후미가 입는 옷이고, 마당은 마당 테마다(없으면 기본 마당) */
export type Wear = { head?: HeadWear; neck?: NeckWear; yard?: YardTheme };
export type WearSlot = keyof Wear;

/** 한 자리를 고르거나(item) 비운다(null). 다른 자리는 그대로이고, 다 벗으면 입은 것 칸을 남기지 않는다 */
export function wearInYard<S extends WearSlot>(state: YardState, slot: S, item: Wear[S] | null): YardState {
  const { [slot]: _off, ...rest } = state.wear ?? {};
  const wear: Wear = item === null ? rest : { ...rest, [slot]: item };
  const { wear: _old, ...base } = state;
  return Object.keys(wear).length > 0 ? { ...base, wear } : base;
}

/** 지금 마당에 보이는 옷. 단골일 때만 보이고, 단골이 아니면 입은 것을 지우지 않고 감춘다 */
export function shownWear(state: YardState | undefined, regular: boolean): Wear {
  if (!regular || !state?.wear) return {};
  const { head, neck, yard } = state.wear;
  return { ...(head ? { head } : {}), ...(neck ? { neck } : {}), ...(yard ? { yard } : {}) };
}
