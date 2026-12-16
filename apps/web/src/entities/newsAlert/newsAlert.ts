import { isLocalDate, NEWS_ALERT_HOUR, newsAlertDays, toLocalDate, type LocalDate } from "@fumineko/domain";
import { useSyncExternalStore } from "react";
import { recall, remember } from "@/platform/deviceMemory";
import { localAlerts } from "@/platform/newsAlert/localAlerts";

/** 소식 알림을 받을지 이 기기에서 답한 것과 답한 날. 답하지 않았으면 null */
export type NewsAlertAnswer = { value: "on" | "off"; on: LocalDate } | null;

/** 답은 기기에만 둔다(알림 허용이 기기마다 따로다). 프로필, 백업, 동기화로 보내지 않는다 */
const ANSWER_KEY = "news-alert";
/** 오늘 소식을 연 날. 우체통(useNews)이 남기고, 알림은 그날 소식을 열었으면 그날 보내지 않는다 */
export const NEWS_OPENED_KEY = "news-opened";

const listeners = new Set<() => void>();
let version = 0;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** 답이나 오늘 소식을 연 것이 바뀌었다고 알려, 알림을 다시 걸고 화면이 새 답을 읽게 한다 */
export function newsAlertInputsChanged(): void {
  version += 1;
  for (const listener of listeners) listener();
}

function parse(raw: string | null): NewsAlertAnswer {
  const [value, on] = raw?.split("|") ?? [];
  return (value === "on" || value === "off") && on !== undefined && isLocalDate(on) ? { value, on } : null;
}

export const readNewsAlertAnswer = (): NewsAlertAnswer => parse(recall(ANSWER_KEY));

/** 이 기기의 답. 바뀌면 다시 그린다. 서버에서 그릴 때는 답이 없다 */
export function useNewsAlertAnswer(): NewsAlertAnswer {
  const raw = useSyncExternalStore(subscribe, () => recall(ANSWER_KEY), () => null);
  return parse(raw);
}

/** 오늘 소식을 열었다고 남긴다. 그날 알림은 보내지 않도록 다시 걸게 한다 */
export function markNewsOpened(today: LocalDate): void {
  remember(NEWS_OPENED_KEY, today);
  newsAlertInputsChanged();
}

/** 알림을 다시 걸어야 하는 때마다 바뀌는 번호 */
export const useNewsAlertVersion = (): number => useSyncExternalStore(subscribe, () => version, () => 0);

/**
 * 소식 알림을 켜거나 끈다. 켤 때만 기기의 알림 허용을 묻고, 허용받지 못하면 꺼짐으로 남는다. 답한 날을 함께 남긴다.
 * 켜졌는지를 돌려준다
 */
export async function setNewsAlert(on: boolean, today: LocalDate): Promise<boolean> {
  const granted = on ? await localAlerts.request() : false;
  remember(ANSWER_KEY, `${granted ? "on" : "off"}|${today}`);
  newsAlertInputsChanged();
  return granted;
}

/** 그 날짜의 기기 시각 알림 시. 시간대는 이 기기의 지금 것이다 */
const alertTime = (date: LocalDate) => new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)), NEWS_ALERT_HOUR);

/** title은 알림 제목, channelName은 Android 알림 설정에 보이는 이름이다. 둘 다 지금 앱 언어의 글이다 */
type RescheduleInput = { newsOn: boolean; title: string; channelName: string; now?: Date };

async function reschedule({ newsOn, title, channelName, now = new Date() }: RescheduleInput): Promise<void> {
  const canAlert = readNewsAlertAnswer()?.value === "on" && newsOn && (await localAlerts.permission()) === "granted";
  if (!canAlert) return localAlerts.replace([], channelName);
  const today = toLocalDate(now);
  const days = newsAlertDays({ today, hour: now.getHours(), openedToday: recall(NEWS_OPENED_KEY) === today });
  return localAlerts.replace(days.map((day) => ({ at: alertTime(day), title })), channelName);
}

/** 앞선 다시 걸기가 끝난 뒤에 다음 것을 시작한다. 겹치면 먼저 시작한 쪽이 뒤에 건 알림을 덮을 수 있다 */
let queue: Promise<void> = Promise.resolve();

/**
 * 소식 알림을 지우고 다시 건다. 켜짐이고 소식을 받고 기기가 허용했을 때만 일곱 통을 걸고, 아니면 지우기만 한다.
 * 앱을 열 때마다 불러 열면 매일부터 다시 센다. 여러 번 불리면 차례로 하고, 답과 허용은 각 차례가 시작할 때 읽는다
 */
export function rescheduleNewsAlerts(input: RescheduleInput): Promise<void> {
  const run = queue.then(() => reschedule(input));
  queue = run.catch(() => undefined);
  return run;
}
