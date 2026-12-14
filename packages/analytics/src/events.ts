import { MILESTONES } from "@fumineko/domain";

/**
 * 이벤트 속성이 가질 수 있는 종류는 셋뿐이다: 0 이상 정수, 참거짓, 정해진 값 중 하나.
 * 자유 문자열 종류가 없어서 한 줄 기록 본문이나 캐릭터 이름 같은 개인 정보를 담을 수 없다.
 */
export type Field = { readonly kind: "count" } | { readonly kind: "bool" } | { readonly kind: "oneOf"; readonly values: readonly string[] };

const count = { kind: "count" } as const;
const bool = { kind: "bool" } as const;
const oneOf = <const V extends readonly string[]>(values: V) => ({ kind: "oneOf", values }) as const;

/** web-vitals가 알려 주는 탐색 종류 */
export const NAVIGATION_TYPES = ["navigate", "reload", "back-forward", "back-forward-cache", "prerender", "restore", "soft-navigation"] as const;

/**
 * 유입 채널. UTM 출처를 먼저 보고, 없으면 들어온 사이트, 그다음 앱 안 브라우저 종류로 이 목록에 접는다.
 * search는 검색 엔진이고, 목록 밖 바깥 사이트는 other, 아무 단서가 없으면 direct다
 */
export const CHANNELS = ["instagram", "tiktok", "youtube", "threads", "kakao", "search", "other", "direct"] as const;

/** 광고 소재 구분. UTM 소재 값이 a, b, c가 아니면 none */
export const CREATIVES = ["a", "b", "c", "none"] as const;

/**
 * 분석 이벤트 표. 지금 부르는 곳이 있는 이벤트만 둔다. 이름과 속성은 snake_case.
 * 기분은 감정 정보라 보내지 않는다.
 */
export const EVENTS = {
  /**
   * 처음 열어 선물 마디를 받았다. 앱 안 브라우저에서 열었는지와, 이어받기 링크로 왔는지(src).
   * channel과 creative는 주소의 UTM에서 읽은 처음 들어온 채널과 소재다(이어받기 링크도 UTM을 이어 간다)
   */
  app_first_opened: { in_app: bool, src: oneOf(["direct", "handoff"]), channel: oneOf(CHANNELS), creative: oneOf(CREATIVES) },
  /**
   * 기기 로컬 날짜가 바뀐 뒤 처음 열었다(하루 한 번). 첫 방문 뒤 지난 날수만 보낸다(0이 첫 방문 날).
   * 사람을 알아보는 식별자가 없어서, 날수별 방문 수와 app_first_opened 수의 비로 D1, D7, 3일 내 재방문을 읽는다
   */
  app_visited: { days_since_first: count },
  /** 후미의 답장(쪽지)을 처음 열었다(봉투마다 한 번). recorded_days가 1이면 첫 봉투의 답장이다 */
  reply_opened: { recorded_days: count },
  /** 엽서 공유 화면을 열었다 */
  share_opened: {},
  /** 공유를 마쳤다. 공유 시트로 보냈는지(file), 이미지를 저장했는지(save), 링크를 복사했는지(copy) */
  share_completed: { how: oneOf(["file", "save", "copy"]) },
  /** 친구가 건넨 쪽지 링크(공유 쪽지 페이지)를 열었다(페이지를 불러올 때마다). 어떤 쪽지인지는 보내지 않는다 */
  note_page_viewed: {},
  /** 공유 쪽지 페이지에서 앱으로 들어가는 버튼을 눌렀다 */
  note_page_started: {},
  /** 앱 안 브라우저에서 바깥 브라우저로 옮기기 안내가 보였다(탭마다 그날 한 번) */
  handoff_shown: {},
  /** 옮기기 안내에서 고른 길 */
  handoff_started: { how: oneOf(["chrome", "line", "safari", "copy"]) },
  /** 이어받기 링크로 열었다. 봉투가 새로 들어왔는지만 보낸다(이미 있거나 그날 다른 봉투가 있으면 거짓) */
  handoff_received: { added: bool },
  /** 하루 기록을 남겼다. 숫자는 예시 기록과 지운 기록을 뺀다 */
  entry_created: { recorded_days: count, streak: count, has_note: bool },
  /** 허리가 목표 길이를 넘었다. 길이는 예시 마디를 뺀다(화면의 축하는 예시 마디도 센다) */
  milestone_reached: { milestone: oneOf(MILESTONES.map((m) => m.id)) },
  /** 오늘 화면에 로그인 권유 한 줄이 보였다(보인 날마다 한 번). 몇 번째 권유인지(1부터) */
  login_prompt_shown: { attempt: count },
  /** 권유가 올 날이었지만 쉬었다(탭마다 그날 한 번). 힘든 기분 날이라는 종류만 보낸다 */
  login_prompt_skipped: { reason: oneOf(["hard_mood"]) },
  /** 로그인 권유를 닫았다 */
  login_prompt_dismissed: {},
  /** 로그인을 시작했다(웹은 Google로 보냈고, 앱은 수단을 골라 로그인 시트를 띄웠다). from은 오늘 권유(prompt), 후미 탭과 설정(me), 단골 시트(dangol), 첫 봉투 전 전에 쓰던 기록 불러오기(returning)다. 앱 안 브라우저에서는 바깥 브라우저를 권하는 시트에서 여기서 로그인을 골랐을 때만 남는다 */
  login_started: { from: oneOf(["prompt", "me", "dangol", "returning"]), in_app: bool },
  /** 로그인을 마쳤다(웹은 Google에서 돌아왔고, 앱은 로그인 시트로 그 자리에서 마쳤다) */
  login_completed: {},
  /** Google 로그인으로 보낸 뒤 로그인 없이 돌아왔다(막혔거나 그만뒀다). 앱 안 브라우저에서 시작했는지 */
  login_failed: { in_app: bool },
  /** 기록을 계정에 올리는 데 동의했다 */
  sync_consented: {},
  /** 동기화하지 못했다. 오류 종류만 보낸다 */
  sync_failed: { reason: oneOf(["offline", "server", "other"]) },
  /** 계정을 지웠다 */
  account_deleted: { kept_local: bool },
  /** 웹 앱 화면의 체감 성능. 웹 앱 화면에서 시작한 탐색만 센다 */
  web_vital: {
    metric: oneOf(["LCP", "INP"]),
    value_ms: count,
    rating: oneOf(["good", "needs-improvement", "poor"]),
    screen: oneOf(["today", "report", "me"]),
    navigation: oneOf(NAVIGATION_TYPES),
  },
} as const satisfies Record<string, Record<string, Field>>;

/** 그 브라우저가 처음 연 페이지. 앱 화면(app)이거나 친구가 건넨 공유 쪽지 페이지(note)다 */
export const FIRST_PAGES = ["app", "note"] as const;

/**
 * 그 브라우저가 처음 들어온 채널과 소재, 처음 연 페이지. 첫 방문에 그 기기에 남기고, PostHog로 가는 모든 이벤트에 붙여 뒤 지표를 채널별로 나눠 본다.
 * 이벤트 표와 같은 종류(정해진 값)만 쓴다
 */
export const FIRST_TOUCH = {
  first_channel: oneOf(CHANNELS),
  first_creative: oneOf(CREATIVES),
  first_page: oneOf(FIRST_PAGES),
} as const satisfies Record<string, Field>;

type FieldValue<F> = F extends { kind: "count" } ? number : F extends { kind: "bool" } ? boolean : F extends { values: readonly (infer V)[] } ? V : never;

export type EventName = keyof typeof EVENTS;
type PropsOf<F> = [keyof F] extends [never] ? Record<string, never> : { [K in keyof F]: FieldValue<F[K]> };
export type EventMap = { [N in EventName]: PropsOf<(typeof EVENTS)[N]> };
export type AnalyticsEvent<N extends EventName = EventName> = { [M in N]: { name: M; props: EventMap[M] } }[N];
export type FirstTouch = { [K in keyof typeof FIRST_TOUCH]: FieldValue<(typeof FIRST_TOUCH)[K]> };
