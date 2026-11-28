import { addDays, type LocalDate } from "./localDate";
import { isActive } from "./records";
import type { Entry } from "./schema";

/**
 * 한 줄 기록의 위기 신호 판정. 기기 안에서만 돌고, 본문과 판정 결과는 어디로도 보내지 않는다.
 * 화면 언어와 상관없이 세 언어 표현을 모두 본다. 진단이 아니라 도움받을 곳을 보일지 정하는 데만 쓰고,
 * 놓치기보다 잘못 거는 쪽을 택한다. 과장 표현("웃겨 죽겠다", "dying to see")은 넣지 않는다.
 * 표현은 정규화(아래 normalizeNote)한 꼴로 적는다. "자살골", "혼자 살기 싫어", "I hurt myself at the gym"처럼
 * 위기가 아닌 문장도 걸릴 수 있고, 그 경우에도 조용한 카드가 한 번 보일 뿐이라 받아들인다.
 */
export const CRISIS_PHRASES = [
  // 한국어
  "죽고싶",
  "죽어버리고싶",
  "자살",
  "자해",
  "사라지고싶",
  "없어지고싶",
  "살기싫",
  "살고싶지않",
  "그만살고싶",
  "목숨을끊",
  "삶을끝내",
  "뒤지고싶",
  "살아서뭐해",
  "유서",
  "극단적선택",
  // 일본어
  "死にた",
  "死のう",
  "消えてしまいたい",
  "生きたくない",
  "消えたい",
  "自殺",
  "自傷",
  "生きていたくない",
  "いなくなりたい",
  "リスカ",
  "タヒにたい",
  "きえたい",
  // 영어
  "wanttodie",
  "killmyself",
  "suicide",
  "suicidal",
  "endmylife",
  "selfharm",
  "hurtmyself",
  "dontwanttolive",
  "donotwanttolive",
  "wannadie",
  "enditall",
  "noreasontolive",
  "cutmyself",
  "betteroffdead",
] as const;

/**
 * 짧아서 다른 낱말 속에 흔히 들어가는 표현. 앞뒤가 글자가 아닌 낱말 하나로 있을 때만 본다.
 * "kms"는 거리 단위로도 쓰여 숫자 바로 뒤에 오면 걸지 않는다("5 kms"). "the last few kms"처럼 수량어 뒤에서는
 * 걸리는데, 조용한 카드가 한 번 보일 뿐이라 받아들인다. 띄어쓰기를 지우지 않은 글에 돌린다.
 */
const CRISIS_WORDS = [/(?<![\p{L}\p{N}])(?<!\p{N}\s+)kms(?!\p{L})/u, /(?<!\p{L})unalive/u] as const;
/**
 * 히라가나 "しにたい"는 "わたしにたいして"(〜に対して)와 겹치므로, 뒤에 して·する·しまして가 오면 걸지 않는다.
 * 정규화한 글에 돌린다.
 */
const CRISIS_PATTERNS = [/しにたい(?!して|する|しまして)/u] as const;

/** 전각과 반각, 대소문자, 띄어쓰기, 문장부호 차이를 지운다 */
export const normalizeNote = (note: string): string =>
  note
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");

export function hasCrisisSignal(note: string | undefined): boolean {
  if (!note) return false;
  const text = normalizeNote(note);
  if (CRISIS_PHRASES.some((p) => text.includes(p)) || CRISIS_PATTERNS.some((p) => p.test(text))) return true;
  const words = note.normalize("NFKC").toLowerCase();
  return CRISIS_WORDS.some((w) => w.test(words));
}

const counted = (entries: readonly Entry[]) => entries.filter((e) => isActive(e) && !e.isSample);

/** 그날 남긴 한 줄에 위기 신호가 있는가. 그날은 랜덤 쪽지 대신 도움받을 곳 카드를 받는다 */
export const isCrisisDay = (entries: readonly Entry[], date: LocalDate): boolean =>
  counted(entries).some((e) => e.localDate === date && hasCrisisSignal(e.note));

/** 힘들어(기분 1)를 이만큼 이어 고르면 도움받을 곳을 한 번 부드럽게 알린다 */
export const HARD_MOOD_RUN_DAYS = 3;
/** 위기 신호가 이 기간 안에 있었으면 결제 안내를 띄우지 않는다 */
export const CRISIS_QUIET_DAYS = 30;

/**
 * 오늘까지 힘들어를 이어 고른 구간의 첫날. 정한 일수에 못 미치면 null.
 * 같은 구간에는 한 번만 알리도록 화면은 이 날짜로 알린 적이 있는지 기억한다.
 */
export function hardMoodRunStart(entries: readonly Entry[], today: LocalDate): LocalDate | null {
  const hard = new Set(counted(entries).filter((e) => e.mood === 1).map((e) => e.localDate));
  let start: LocalDate | null = null;
  let days = 0;
  for (let d = today; hard.has(d); d = addDays(d, -1)) {
    start = d;
    days++;
  }
  return days >= HARD_MOOD_RUN_DAYS ? start : null;
}

/** 결제 안내를 띄워도 되는가. 최근에 위기 신호가 보인 기기에는 띄우지 않는다(판정은 기록에서 매번 다시 한다) */
export function canShowPaywall(entries: readonly Entry[], today: LocalDate): boolean {
  const from = addDays(today, -CRISIS_QUIET_DAYS);
  return !counted(entries).some((e) => e.localDate > from && e.localDate <= today && hasCrisisSignal(e.note));
}

/**
 * 도움받을 곳. 지역은 화면 언어로 정한다(위치 권한과 IP는 쓰지 않는다). 국제 안내는 늘 함께 보인다.
 * 이름과 운영 시간은 `packages/i18n`의 `help.lines`가 id로 찾는다. 번호는 공식 출처로 확인한 값이다.
 */
export const HELPLINES = {
  kr: [{ id: "kr109", tel: "109", display: "109" }],
  jp: [{ id: "jpYorisoi", tel: "0120279338", display: "0120-279-338" }],
  us: [{ id: "us988", tel: "988", sms: "988", display: "988" }],
  intl: [{ id: "findahelpline", url: "https://findahelpline.com" }],
} as const;
export type HelplineRegion = keyof typeof HELPLINES;
export type Helpline = (typeof HELPLINES)[HelplineRegion][number];

const REGION_BY_LOCALE: Record<string, Exclude<HelplineRegion, "intl">> = { ko: "kr", ja: "jp", en: "us" };

/** 화면 언어에 맞는 도움받을 곳과 국제 안내 */
export const helplinesFor = (locale: string): readonly Helpline[] => {
  const region = REGION_BY_LOCALE[locale];
  return [...(region ? HELPLINES[region] : []), ...HELPLINES.intl];
};
