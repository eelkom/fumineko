/**
 * 기기 로컬 날짜 `YYYY-MM-DD`. 날짜 판정은 모두 이 파일을 거친다.
 * 달력 계산은 UTC 자정으로 하므로 서머타임이 하루 길이를 바꾸지 못한다.
 */
export type LocalDate = string;

const pad = (n: number) => String(n).padStart(2, "0");

/** 시각을 기기 시간대의 날짜로 바꾼다. 시간대에 기대는 곳은 여기 하나다. */
export function toLocalDate(at: Date): LocalDate {
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

function parts(d: LocalDate): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!match) throw new RangeError(`not a local date: ${d}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function fromUtc(ms: number): LocalDate {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(d: LocalDate, n: number): LocalDate {
  const [y, m, day] = parts(d);
  return fromUtc(Date.UTC(y, m - 1, day + n));
}

/** 달을 옮기고, 그 달에 같은 날이 없으면 말일로 맞춘다(3월 31일의 한 달 전은 2월 말일). */
export function addMonths(d: LocalDate, n: number): LocalDate {
  const [y, m, day] = parts(d);
  const lastDay = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(y, m - 1 + n, Math.min(day, lastDay)));
}

/** 화면에 날짜를 쓸 때만 쓴다. 그 날짜의 기기 시간대 정오(자정 근처 서머타임 경계를 피한다) */
export function localDateToDate(d: LocalDate): Date {
  const [y, m, day] = parts(d);
  return new Date(y, m - 1, day, 12);
}

/** 월요일 0 ~ 일요일 6 */
export function weekdayMon0(d: LocalDate): number {
  const [y, m, day] = parts(d);
  return (new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7;
}
