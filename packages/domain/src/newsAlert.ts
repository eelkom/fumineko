import { addDays, type LocalDate } from "./localDate";
import { keepSafeQuiet, recordDayNumber } from "./keepSafe";
import type { Entry } from "./schema";

/** 소식 알림을 보내는 기기 시각(시). 사용자가 고르지 않는다 */
export const NEWS_ALERT_HOUR = 20;

/** 첫 통 뒤 이어지는 알림 사이의 날 수. 앱을 열지 않으면 이만큼씩 뜸해지고, 첫 통과 합쳐 일곱 통 뒤 멈춘다 */
export const NEWS_ALERT_GAPS = [1, 2, 3, 5, 8, 13] as const;

/** 한 번에 걸어 두는 소식 알림 수. 첫 통과 간격마다 한 통씩이다 */
export const NEWS_ALERT_COUNT = NEWS_ALERT_GAPS.length + 1;

/** 소식 알림을 처음 묻는 봉투 보낸 날의 차례 */
const ASK_FROM_DAY = 3;

/**
 * 오늘 소식 알림을 받을지 물을 날인가. 오늘 봉투를 보냈고 그날이 세 번째 이후로 보낸 날이며(예시와 지운 기록은 세지 않는다),
 * 오늘 기분이 힘들어나 별로야가 아닐 때다(그날은 다음 봉투를 보낸 날로 미룬다). 이미 답했는지는 기기가 따로 본다
 */
export function newsAlertAskDue(entries: readonly Entry[], today: LocalDate): boolean {
  const day = recordDayNumber(entries, today);
  return day !== null && day >= ASK_FROM_DAY && keepSafeQuiet(entries, today) === null;
}

/**
 * 지금부터 예약할 소식 알림 일곱 통의 날짜. 지금이 오늘 알림 시각 전이고 오늘 소식을 열지 않았으면 오늘부터, 아니면 내일부터다.
 * 앱을 열 때마다 다시 계산해 걸므로, 열면 매일부터 다시 세고 열지 않으면 간격대로 뜸해지다 멈춘다
 */
export function newsAlertDays({ today, hour, openedToday }: { today: LocalDate; hour: number; openedToday: boolean }): LocalDate[] {
  const first = hour < NEWS_ALERT_HOUR && !openedToday ? today : addDays(today, 1);
  const days = [first];
  for (const gap of NEWS_ALERT_GAPS) days.push(addDays(days.at(-1)!, gap));
  return days;
}
