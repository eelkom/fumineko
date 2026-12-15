import { FREE_FRIEND_DAYS, YARD_ANNIVERSARY_DAYS, YARD_BEHAVIOR_LEVEL, YARD_LOG_MIN_ROWS, type YardLogKind } from "./constants";
import { addDays, toLocalDate, type LocalDate } from "./localDate";
import { newsFor, type NewsId } from "./news";
import type { NoteId } from "./constants";
import { isActive } from "./records";
import type { Entry, YardLogItem, YardState } from "./schema";
import { dayPart, freeVisitor, lightsAreOff, metDay, todayLog, yardVisitors, type DayPart, type FriendId } from "./yard";

/** 마당 화면이 보일 말을 고르는 데 쓰는 지금의 모든 것 */
export interface YardScene {
  state: YardState;
  now: Date;
  /** 후미와 처음 만난 날. 아직 없으면 null */
  firstMet: LocalDate | null;
  entries: readonly Entry[];
  /** 단골인가. 단골 마당에는 날마다 친구가 온다. 모르면 무료 마당이다 */
  regular?: boolean;
}

export type YardSpeech =
  | { key: "firstDay" | "returned" | "recovered" | "sleep" | "levelUp" | "greet" }
  | { key: "friend"; friend: FriendId }
  | { key: "anniversary"; day: number };

/** 누른 후미의 대답. 펴 본 오늘 답장이나 그날 소식 한 줄이다 */
export type YardAnswer = { key: "reply"; noteId: NoteId } | { key: "news"; newsId: NewsId };

export interface YardStatus {
  /** 지금 후미는 */
  doing: { key: "sleeping" | "firstDay" | "returned" | "recovered" | "greeting" } | { key: "withFriend"; friend: FriendId } | { key: "time"; part: DayPart };
  /** 후미 마음 줄 오른쪽 설명 */
  heart: { key: "sulky" | "recovered" | "lightsOff" } | { key: "level"; level: number };
  /** 기록 아래 안내 한 줄 */
  footer: { key: "sleeping" | "firstDay" | "tidy" | "play" } | { key: "friend"; friend: FriendId };
}

export type YardLogWhen =
  | { kind: "untilYesterday" | "yesterday" | "dayBefore" | "now" }
  | { kind: "at"; at: string }
  | { kind: "onDay"; day: number };
export type YardLogWhat =
  | { key: "rested" | "letters"; n: number }
  | { key: "friendVisited" | "friendComing"; friend: FriendId }
  | { key: "envelope" | "envelopeFirst" }
  | { key: "levelUp"; level: number }
  | { key: Exclude<YardLogKind, "levelUp">; friend?: FriendId };
export interface YardLogRow {
  when: YardLogWhen;
  what: YardLogWhat;
}

/** 마당이 세는 봉투. 지운 것과 예시는 뺀다 */
const realEnvelopes = (entries: readonly Entry[]): Entry[] => entries.filter((e) => isActive(e) && !e.isSample);

/** 후미 마음 단계로 열리는 행동 */
export type YardBehavior = keyof typeof YARD_BEHAVIOR_LEVEL;

/** 그 행동이 열렸는가. 단계는 내려가지 않으니 한 번 열린 행동은 흐려진 칸이 있어도 그대로다 */
export const behaviorOpen = (state: YardState, behavior: YardBehavior): boolean => state.level + 1 >= YARD_BEHAVIOR_LEVEL[behavior];

/** 화면이 함께 쓰는 지금의 사실 */
function factsOf(scene: YardScene) {
  const today = toLocalDate(scene.now);
  const hour = scene.now.getHours();
  const day = metDay(scene.firstMet, today);
  const regular = scene.regular === true;
  /** 지금 마당에 있는 친구 가운데 먼저 말을 걸 친구. 셋이 모이는 날은 차례의 첫 친구다 */
  const visitor = yardVisitors({ metDay: day, regular, hour })[0] ?? null;
  const log = todayLog(scene.state, today);
  const part = dayPart(hour);
  const sent = realEnvelopes(scene.entries).some((e) => e.localDate === today);
  return {
    today,
    day,
    part,
    sent,
    regular,
    /** 마중: 봉투를 보내기 전 아침에 마당 문 앞에서 기다린다. 무료는 친구가 처음 온 아침에 친구가 먼저이고, 친구가 날마다 오는 단골은 마중도 본다 */
    greeting: part === "morning" && !sent && (visitor === null || regular) && behaviorOpen(scene.state, "greet"),
    visitor,
    asleep: lightsAreOff(scene.state, today, hour),
    sulky: scene.state.sulky === true,
    log,
    welcomed: log.some((item) => item.kind === "welcome"),
    leveledUp: log.some((item) => item.kind === "levelUp"),
  };
}

/** 마당 후미의 자세. 확정 그림은 그대로 두고 표정, 자리, 작은 선으로만 나눈다 */
export type FumiPose = "sleep" | "sulky" | "greet" | "stretch" | "doze" | "sunset" | "drowsy" | "roll" | "nap" | "rest";

const POSE_BEFORE = { morning: "stretch", day: "doze", evening: "sunset", night: "drowsy" } as const satisfies Record<DayPart, FumiPose>;
const POSE_AFTER = { morning: "roll", day: "nap", evening: "rest", night: "drowsy" } as const satisfies Record<DayPart, FumiPose>;

/**
 * 지금 후미의 자세. 불을 끈 밤은 잠들고, 서운한 동안은 시무룩하다. 그 밖에는 시간대와 그날 봉투를 보냈는지로 정한다.
 * 보내기 전은 아침 기지개, 낮 우체통 옆 꾸벅, 저녁 노을 보기, 밤 졸린 눈이고, 보낸 뒤는 아침 뒹굴기, 낮 낮잠, 저녁 쉬기, 밤 졸린 눈이다.
 * 뒹굴기가 열리기 전 보낸 아침은 편히 쉬고, 마중이 열리면 보내기 전 아침에 마당 문 앞에서 기다린다
 */
export function fumiPose(scene: YardScene): FumiPose {
  const f = factsOf(scene);
  if (f.asleep) return "sleep";
  if (f.sulky) return "sulky";
  if (f.greeting) return "greet";
  const pose = (f.sent ? POSE_AFTER : POSE_BEFORE)[f.part];
  return pose === "roll" && !behaviorOpen(scene.state, "roll") ? "rest" : pose;
}

/**
 * 후미가 먼저 거는 말. 불을 끈 밤은 늘 잘 자라는 말이다. 그날 처음 열었으면 처음 온 날, 친구가 온 날, 기념일, 돌아온 날 순서로 먼저 말하고,
 * 단계가 오른 날과 돌아와 쓰다듬은 날은 그 이야기를 하고, 마중하는 아침은 기다렸다고 한다. 그런 날이 아니거나 같은 날 다시 열면 먼저 말하지 않는다(null).
 * 그날 처음 연 화면에서 쓰다듬어 마음이 돌아오거나 단계가 오르면 그 자리에서 그 이야기로 바뀐다
 */
export function yardSpeech(scene: YardScene, first: boolean): YardSpeech | null {
  const f = factsOf(scene);
  if (f.asleep) return { key: "sleep" };
  if (!first) return null;
  if (f.day === 1) return { key: "firstDay" };
  if (f.visitor) return { key: "friend", friend: f.visitor };
  if ((YARD_ANNIVERSARY_DAYS as readonly number[]).includes(f.day)) return { key: "anniversary", day: f.day };
  if (f.sulky) return { key: "returned" };
  if (f.leveledUp) return { key: "levelUp" };
  if (f.welcomed) return { key: "recovered" };
  if (f.greeting) return { key: "greet" };
  return null;
}

/**
 * 후미를 눌렀을 때의 대답. 펴 본 오늘 답장(openedReply)이 있으면 그 답장이고, 없으면 우체통과 같은 그날 소식이다.
 * 아직 펴지 않은 답장은 먼저 말해 버리지 않도록 null로 넘긴다. 소식을 껐고 답장도 없으면 말이 없다(null)
 */
export function yardAnswer(today: LocalDate, { openedReply, newsOn }: { openedReply: NoteId | null; newsOn: boolean }): YardAnswer | null {
  if (openedReply) return { key: "reply", noteId: openedReply };
  return newsOn ? { key: "news", newsId: newsFor(today) } : null;
}

/** 지금 후미는, 마음 칸 설명, 아래 안내 한 줄. 모두 지금 상태에서 파생하고 저장하지 않는다 */
export function yardStatus(scene: YardScene): YardStatus {
  const f = factsOf(scene);
  const doing: YardStatus["doing"] = f.asleep
    ? { key: "sleeping" }
    : f.day === 1
      ? { key: "firstDay" }
      : f.visitor
        ? { key: "withFriend", friend: f.visitor }
        : f.sulky
          ? { key: "returned" }
          : f.welcomed
            ? { key: "recovered" }
            : f.greeting
              ? { key: "greeting" }
              : { key: "time", part: f.part };
  const heart: YardStatus["heart"] = f.asleep ? { key: "lightsOff" } : f.sulky ? { key: "sulky" } : f.welcomed ? { key: "recovered" } : { key: "level", level: scene.state.level + 1 };
  const footer: YardStatus["footer"] = f.asleep
    ? { key: "sleeping" }
    : f.day === 1
      ? { key: "firstDay" }
      : f.visitor
        ? { key: "friend", friend: f.visitor }
        : f.sulky || scene.state.leaves > 0
          ? { key: "tidy" }
          : { key: "play" };
  return { doing, heart, footer };
}

/** 오늘 적힌 일 하나의 문장 재료. 단계가 오른 일은 지금 단계를 함께 보인다 */
function logWhat(item: YardLogItem, level: number): YardLogWhat {
  if (item.kind === "levelUp") return { key: "levelUp", level };
  return item.friend ? { key: item.kind, friend: item.friend } : { key: item.kind };
}

/** 실제 봉투(예시와 지운 기록을 뺀)를 보낸 날 */
const sentDays = (entries: readonly Entry[]): Set<LocalDate> => new Set(realEnvelopes(entries).map((e) => e.localDate));

/** 어제부터 거꾸로 이어진, 만난 뒤 봉투를 보내지 않은 날 수 */
function restedBefore(today: LocalDate, firstMet: LocalDate | null, sent: Set<LocalDate>): number {
  if (firstMet === null) return 0;
  let n = 0;
  for (let d = addDays(today, -1); d >= firstMet && !sent.has(d); d = addDays(d, -1)) n++;
  return n;
}

/** 무료 친구가 처음 오는 날과 그 친구. 정수 키는 작은 수부터 나오므로 날 순서다 */
const FREE_FRIENDS = Object.entries(FREE_FRIEND_DAYS).map(([day, friend]) => [Number(day), friend] as const);

/**
 * 오늘 후미네 기록. 지난날(어제까지 쉰 날, 어제나 그저께 다녀간 친구), 오늘 일(시각 순서), 지금(우체통 편지) 순서이고,
 * 세 줄이 안 차면 다음에 올 무료 친구로 채운다. 단골은 친구가 날마다 오므로 지난 방문과 다음에 올 친구를 적지 않는다
 */
export function yardLog(scene: YardScene): YardLogRow[] {
  const f = factsOf(scene);
  const sent = sentDays(scene.entries);
  const rows: YardLogRow[] = [];

  const rested = restedBefore(f.today, scene.firstMet, sent);
  if (rested > 0) rows.push({ when: { kind: rested > 1 ? "untilYesterday" : "yesterday" }, what: { key: "rested", n: rested } });
  for (const [ago, kind] of f.regular ? [] : ([[1, "yesterday"], [2, "dayBefore"]] as const)) {
    const friend = freeVisitor(f.day - ago);
    if (friend) rows.push({ when: { kind }, what: { key: "friendVisited", friend } });
  }

  const happened: { at: string; what: YardLogWhat }[] = f.log.map((item) => ({ at: item.at, what: logWhat(item, scene.state.level + 1) }));
  const envelope = realEnvelopes(scene.entries).find((e) => e.localDate === f.today);
  if (envelope) {
    const first = ![...sent].some((d) => d < f.today);
    happened.push({ at: envelope.createdAt, what: { key: first ? "envelopeFirst" : "envelope" } });
  }
  happened.sort((a, b) => a.at.localeCompare(b.at));
  rows.push(...happened.map(({ at, what }) => ({ when: { kind: "at" as const, at }, what })));

  if (scene.state.unreadLetters > 0) rows.push({ when: { kind: "now" }, what: { key: "letters", n: scene.state.unreadLetters } });

  const coming = f.regular ? undefined : FREE_FRIENDS.find(([day]) => day > f.day);
  if (rows.length < YARD_LOG_MIN_ROWS && coming) rows.push({ when: { kind: "onDay", day: coming[0] }, what: { key: "friendComing", friend: coming[1] } });
  return rows;
}
