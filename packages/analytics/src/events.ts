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
 * 분석 이벤트 표. 지금 부르는 곳이 있는 이벤트만 둔다. 이름과 속성은 snake_case.
 * 기분은 감정 정보이고 위기 신호와 가까워 보내지 않는다.
 */
export const EVENTS = {
  /** 처음 열어 선물 마디를 받았다. 앱 안 브라우저에서 열었는지와, 이어받기 링크로 왔는지(src) */
  app_first_opened: { in_app: bool, src: oneOf(["direct", "handoff"]) },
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
  /** 권유가 올 날이었지만 쉬었다(탭마다 그날 한 번). 힘든 기분 날인지 위기 신호 날인지 종류만 보낸다 */
  login_prompt_skipped: { reason: oneOf(["hard_mood", "crisis"]) },
  /** 로그인 권유를 닫았다 */
  login_prompt_dismissed: {},
  /** Google 로그인으로 보냈다. 앱 안 브라우저에서는 바깥 브라우저를 권하는 시트에서 여기서 로그인을 골랐을 때만 남는다 */
  login_started: { from: oneOf(["prompt", "me"]), in_app: bool },
  /** Google 로그인에서 돌아와 로그인을 마쳤다 */
  login_completed: {},
  /** Google 로그인으로 보낸 뒤 로그인 없이 돌아왔다(막혔거나 그만뒀다). 앱 안 브라우저에서 시작했는지 */
  login_failed: { in_app: bool },
  /** 기록을 계정에 올리는 데 동의했다 */
  sync_consented: {},
  /** 동기화하지 못했다. 오류 종류만 보낸다 */
  sync_failed: { reason: oneOf(["offline", "server", "other"]) },
  /**
   * 후미 탭 잠긴 우표첩에서 "앱 나오면 알려 주세요"를 처음 신청했다(웹은 결제도 가격도 없이 의향만 잰다).
   * wish는 신청할 때 고른 가장 기대하는 우표첩 칸이고, 고르지 않았으면 none이다. 값은 우표첩 잠긴 칸과 하나씩 맞는다
   */
  app_notice_requested: { wish: oneOf(["mood_set", "past_seasons", "postmarks", "season_outfits", "none"]) },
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

type FieldValue<F> = F extends { kind: "count" } ? number : F extends { kind: "bool" } ? boolean : F extends { values: readonly (infer V)[] } ? V : never;

export type EventName = keyof typeof EVENTS;
type PropsOf<F> = [keyof F] extends [never] ? Record<string, never> : { [K in keyof F]: FieldValue<F[K]> };
export type EventMap = { [N in EventName]: PropsOf<(typeof EVENTS)[N]> };
export type AnalyticsEvent<N extends EventName = EventName> = { [M in N]: { name: M; props: EventMap[M] } }[N];
