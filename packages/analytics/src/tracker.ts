import { EVENTS, FIRST_TOUCH, type AnalyticsEvent, type EventMap, type EventName, type Field, type FirstTouch } from "./events";

/** 이벤트를 받아 바깥으로 보내는 곳(분석 서비스 어댑터, 개발 콘솔) */
export type Sink = (event: AnalyticsEvent) => void;

const isEventName = (name: string): name is EventName => Object.hasOwn(EVENTS, name);

const valid = (field: Field, value: unknown): boolean => {
  if (field.kind === "count") return typeof value === "number" && Number.isInteger(value) && value >= 0;
  if (field.kind === "bool") return typeof value === "boolean";
  return typeof value === "string" && field.values.includes(value);
};

/**
 * 표와 맞는 이벤트만 돌려준다. 모르는 이벤트·키, 빠진 키, 표 밖의 값이 하나라도 있으면 통째로 버린다
 * (일부만 남은 이벤트는 퍼널 숫자를 비틀고, 타입을 우회한 호출이 본문을 실어 보내지 못하게 한다).
 */
export function sanitize(name: string, props: unknown): AnalyticsEvent | null {
  if (!isEventName(name) || typeof props !== "object" || props === null) return null;
  const fields: Record<string, Field> = EVENTS[name];
  const entries = Object.entries(props);
  if (entries.length !== Object.keys(fields).length) return null;
  for (const [key, value] of entries) {
    const field = Object.hasOwn(fields, key) ? fields[key] : undefined;
    if (!field || !valid(field, value)) return null;
  }
  return { name, props: Object.fromEntries(entries) } as AnalyticsEvent;
}

/**
 * 기기에 남긴 처음 채널, 소재, 페이지를 다시 읽는다. 모두 목록 안이면 그 값만, 아니면 null(고쳐 쓴 값이 나가지 않게).
 * 처음 페이지를 남기기 전의 값은 페이지가 없으므로 앱(app)으로 읽는다
 */
export function parseFirstTouch(value: unknown): FirstTouch | null {
  if (typeof value !== "object" || value === null) return null;
  const record: Record<string, unknown> = { first_page: "app", ...value };
  const keys = Object.keys(FIRST_TOUCH) as (keyof FirstTouch)[];
  if (!keys.every((key) => valid(FIRST_TOUCH[key], record[key]))) return null;
  return Object.fromEntries(keys.map((key) => [key, record[key]])) as FirstTouch;
}

export interface TrackerOptions {
  /** 지금 보낼 곳. 없으면 아무 데도 보내지 않는다 */
  sink: () => Sink | null;
  /** 사용자가 수집을 원하지 않으면 false */
  isEnabled?: () => boolean;
  /** 표와 맞지 않아 버린 이벤트(개발 중 경고용) */
  onInvalid?: (name: string) => void;
  /** 보낼 곳에서 난 오류. 앱으로 던지지 않는다 */
  onError?: (error: unknown) => void;
}

export function createTracker({ sink, isEnabled = () => true, onInvalid, onError }: TrackerOptions) {
  return {
    /** 앱 흐름을 막지 않도록 어떤 경우에도 던지지 않는다 */
    track<N extends EventName>(name: N, props: EventMap[N]): void {
      try {
        const target = sink();
        if (!target || !isEnabled()) return;
        const event = sanitize(name, props);
        if (!event) {
          onInvalid?.(name);
          return;
        }
        target(event);
      } catch (error) {
        onError?.(error);
      }
    },
  };
}
export type Tracker = ReturnType<typeof createTracker>;
