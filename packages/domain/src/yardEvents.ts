import { FREE_FRIEND_DAYS, type YardLogKind } from "./constants";
import { toLocalDate, type LocalDate } from "./localDate";
import type { Entry, YardState } from "./schema";
import { emptyYard, metDay, recordEnvelope, regularVisitors, yardAction, yardVisitors, type FriendId } from "./yard";

const withLog = (state: YardState, kind: YardLogKind, now: Date, friend?: FriendId): YardState => ({
  ...state,
  log: [...(state.log ?? []), { at: now.toISOString(), kind, ...(friend ? { friend } : {}) }],
});

/** 일 뒤에 단계가 올랐으면 그것도 적는다 */
const withLevelUp = (before: YardState, after: YardState, now: Date): YardState =>
  after.level > before.level ? withLog(after, "levelUp", now) : after;

/**
 * 그날 처음 연 말을 건넬 차례인가. 처음이면 오늘을 적어 같은 날 다시 열 때는 먼저 말하지 않게 한다.
 * openYard 다음, 마당 화면이 말을 고르기 전에 부른다
 */
export function greetYard(state: YardState, today: LocalDate): { state: YardState; first: boolean } {
  if (state.speechOn === today) return { state, first: false };
  return { state: { ...state, speechOn: today }, first: true };
}

/**
 * 마당에 들렀다. 처음 온 날은 그 시각을 적는다. 무료 친구는 비운 날에도 오므로 오는 날이 지났으면 만난 친구에 더하고,
 * 단골이면 그날 차례 친구(모이는 날은 셋)도 더한다. 친구가 마당에 있는 시각에 처음 마주쳤으면 그 시각도 적는다.
 * 같은 일은 한 번만 적어 여러 번 불러도 결과가 같다. 앱을 열 때와 마당 화면을 열 때 openYard 다음에 부른다
 */
export function visitYard(state: YardState, now: Date, firstMet: LocalDate | null, { regular = false }: { regular?: boolean } = {}): YardState {
  const today = toLocalDate(now);
  const day = metDay(firstMet, today);
  let s = state;
  if (day === 1 && !(s.log ?? []).some((item) => item.kind === "arrived")) s = withLog(s, "arrived", now);
  const met = s.friendsMet ?? [];
  const free = Object.entries(FREE_FRIEND_DAYS).filter(([d]) => Number(d) <= day).map(([, friend]) => friend);
  // 후미를 만나기 전에는 단골이어도 친구가 오지 않는다
  const daily = regular && firstMet !== null ? regularVisitors(day) : [];
  const came = [...new Set([...free, ...daily])].filter((friend) => !met.includes(friend));
  if (came.length === 0) return s;
  s = { ...s, friendsMet: [...met, ...came] };
  const here = yardVisitors({ metDay: day, regular: daily.length > 0, hour: now.getHours() }).filter((friend) => came.includes(friend));
  return here.reduce((next, friend) => withLog(next, "friend", now, friend), s);
}

/**
 * 마당에서 한 일(yardAction)을 그 시각과 함께 적는다. 아무 일도 아니었던 일(낙엽 없는 쓸기, 낮의 불 끄기)과
 * 그날 두 번째 쓰다듬기는 적지 않는다. 돌아와 처음 쓰다듬은 일은 마음이 돌아온 일로 적는다
 */
export function actInYard(state: YardState, action: "pet" | "lightsOff" | "sweep", now: Date): YardState {
  const today = toLocalDate(now);
  const after = yardAction(state, action, today, now.getHours());
  return withLevelUp(state, logAction(state, after, action, today, now), now);
}

function logAction(state: YardState, after: YardState, action: "pet" | "lightsOff" | "sweep", today: LocalDate, now: Date): YardState {
  if (action === "pet") {
    if (state.sulky) return withLog(after, "welcome", now);
    const petted = state.dayOn === today && (state.dayDone ?? []).includes("pet");
    return petted ? after : withLog(after, "pet", now);
  }
  if (action === "sweep") return state.leaves > 0 ? withLog(after, "sweep", now) : after;
  return after.lightsOffOn !== state.lightsOffOn ? withLog(after, "lightsOff", now) : after;
}

/** 오늘 보낸 봉투로 마음 점수를 세고(recordEnvelope), 단계가 오르면 적는다. 봉투를 받은 일은 기록에서 파생하므로 적지 않는다 */
export function envelopeInYard(state: YardState | undefined, entry: Entry, now: Date): YardState {
  const before = state ?? emptyYard();
  return withLevelUp(before, recordEnvelope(before, entry, toLocalDate(now)), now);
}
