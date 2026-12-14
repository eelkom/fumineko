import { HEAD_WEAR, NECK_WEAR, SEASON_GIFTS, YARD_THEMES } from "./constants";
import type { LocalDate } from "./localDate";
import type { YardState } from "./schema";

export type HeadWear = (typeof HEAD_WEAR)[number];
export type NeckWear = (typeof NECK_WEAR)[number];
export type YardTheme = (typeof YARD_THEMES)[number];
/** 꾸미기 자리와 자리마다 고른 것. 머리와 목은 짧은 후미가 입는 옷이고, 마당은 마당 테마다(없으면 기본 마당) */
export type Wear = { head?: HeadWear; neck?: NeckWear; yard?: YardTheme };
export type WearSlot = keyof Wear;

/** 고를 수 있는 옷과 마당 하나 */
export type DecorPick = NonNullable<Wear[WearSlot]>;

/**
 * 한 자리를 고르거나(item) 비운다(null). 다른 자리는 그대로이고, 다 벗으면 입은 것 칸을 남기지 않는다.
 * 고른 것은 단골 상자(tried)에 한 번 남고, 벗어도 지우지 않는다
 */
export function wearInYard<S extends WearSlot>(state: YardState, slot: S, item: Wear[S] | null): YardState {
  const { [slot]: _off, ...rest } = state.wear ?? {};
  const wear: Wear = item === null ? rest : { ...rest, [slot]: item };
  const { wear: _old, ...base } = state;
  const picked: string | null | undefined = item;
  const tried = picked == null || state.tried?.includes(picked) ? state.tried : [...(state.tried ?? []), picked];
  const next: YardState = tried ? { ...base, tried } : base;
  return Object.keys(wear).length > 0 ? { ...next, wear } : next;
}

/**
 * 지금 마당에 보이는 것. 단골이면 입은 것이 다 보이고, 단골이 아니면 결제한 적이 있는 사람이 받은 계절 선물만 보인다.
 * 감춘 것은 지우지 않아 다시 단골이 되면 그대로 보인다
 */
export function shownWear(state: YardState | undefined, regular: boolean): Wear {
  if (!state?.wear) return {};
  const { head, neck, yard } = state.wear;
  return {
    ...(head && canPick(state, regular, head) ? { head } : {}),
    ...(neck && canPick(state, regular, neck) ? { neck } : {}),
    ...(yard && canPick(state, regular, yard) ? { yard } : {}),
  };
}

/** 이 옷이나 마당을 고르고 입힐 수 있는가. 단골이면 다, 아니면 결제한 적이 있는 사람이 받은 계절 선물만이다 */
export function canPick(state: YardState | undefined, regular: boolean, item: DecorPick): boolean {
  return regular || keptGifts(state).has(item);
}

/** 해지한 뒤에도 남는 계절 선물. 결제한 적이 있을 때 받은 모든 계절 선물의 옷과 마당이다 */
function keptGifts(state: YardState | undefined): ReadonlySet<DecorPick> {
  if (!state?.paid) return new Set();
  return new Set(SEASON_GIFTS.filter((g) => state.gifts?.some((key) => key.startsWith(`${g.season}-`))).flatMap((g) => g.items));
}

/** 체험이 아닌 결제로 단골임을 남긴다 */
export function markPaid(state: YardState): YardState {
  return state.paid ? state : { ...state, paid: true };
}

/** 계절 선물이 오는 계절 */
export type GiftSeason = (typeof SEASON_GIFTS)[number]["season"];
/** 한 계절의 선물: 키(winter-2026처럼 계절과 시작한 해), 계절, 옷과 마당 */
export type SeasonGift = { key: string; season: GiftSeason; items: readonly DecorPick[] };

/** 그날의 계절 선물. 선물이 있는 계절이 아니면 null이다 */
export function seasonGiftOn(today: LocalDate): SeasonGift | null {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const gift = SEASON_GIFTS.find((g) => (g.months as readonly number[]).includes(month));
  if (!gift) return null;
  // 1월과 2월은 지난해 12월에 시작한 겨울이다
  const startYear = month < gift.months[0] ? year - 1 : year;
  return { key: `${gift.season}-${startYear}`, season: gift.season, items: gift.items };
}

/** 단골인 동안 그 계절에 앱을 열면 계절 선물을 받는다. 이미 받았으면 그대로다 */
export function receiveSeasonGift(state: YardState, today: LocalDate): YardState {
  const gift = seasonGiftOn(today);
  if (!gift || state.gifts?.includes(gift.key)) return state;
  return { ...state, gifts: [...(state.gifts ?? []), gift.key] };
}

/** 받았지만 아직 알리지 않은 이 계절의 선물. 지난 계절의 선물은 알리지 않는다 */
export function unseenGift(state: YardState | undefined, today: LocalDate): SeasonGift | null {
  const gift = seasonGiftOn(today);
  if (!gift || !state?.gifts?.includes(gift.key) || state.giftSeen === gift.key) return null;
  return gift;
}

/** 계절 선물을 알렸다고 남긴다 */
export function seeGift(state: YardState, key: string): YardState {
  return { ...state, giftSeen: key };
}

/** 옷이나 마당이 들어가는 자리 */
export function slotOf(item: DecorPick): WearSlot {
  if ((HEAD_WEAR as readonly string[]).includes(item)) return "head";
  return (NECK_WEAR as readonly string[]).includes(item) ? "neck" : "yard";
}

const SLOT_ORDER: readonly WearSlot[] = ["head", "neck", "yard"];
const KNOWN: ReadonlySet<string> = new Set<string>([...HEAD_WEAR, ...NECK_WEAR, ...YARD_THEMES]);

/** 단골 상자. 골라 본 옷과 마당이고, 마지막에 입던 것이 머리, 목, 마당 순으로 앞에 와 입던 것 표시가 붙는다 */
export function boxOf(state: YardState | undefined): { item: DecorPick; worn: boolean }[] {
  const wear = state?.wear ?? {};
  const worn = SLOT_ORDER.map((slot) => wear[slot]).filter((item): item is DecorPick => item !== undefined);
  const rest = (state?.tried ?? []).filter((item): item is DecorPick => KNOWN.has(item) && !(worn as readonly string[]).includes(item));
  return [...worn.map((item) => ({ item, worn: true })), ...rest.map((item) => ({ item, worn: false }))];
}
