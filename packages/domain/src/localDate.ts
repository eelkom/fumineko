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

/** 시각의 기기 로컬 시(0~23). 시간대(아침, 낮, 저녁, 밤)를 가를 때 쓴다 */
export const localHour = (at: Date): number => at.getHours();

function parts(d: LocalDate): [number, number, number] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!match) throw new RangeError(`not a local date: ${d}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** 있는 날짜의 `YYYY-MM-DD`인지 본다. 저장 스키마(localDateSchema)도 이것을 부르고, zod를 쓰지 않아 화면 첫 진입 번들을 가볍게 둔다 */
export function isLocalDate(value: string): value is LocalDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  // Date.UTC는 0~99년을 1900년대로 옮기므로 해를 따로 넣는다
  const last = new Date(0);
  last.setUTCFullYear(y, m, 0);
  return m >= 1 && m <= 12 && d >= 1 && d <= last.getUTCDate();
}

function fromUtc(ms: number): LocalDate {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(d: LocalDate, n: number): LocalDate {
  const [y, m, day] = parts(d);
  return fromUtc(Date.UTC(y, m - 1, day + n));
}

/** from에서 to까지 달력으로 센 날 수. to가 앞이면 음수다. 시간대와 서머타임을 타지 않게 UTC 날짜로 센다 */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  const [fy, fm, fd] = parts(from);
  const [ty, tm, td] = parts(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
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

/** 그 날짜의 기기 시간대 hour시(0~23). 서머타임으로 없는 시각이면 그 뒤 첫 시각이다 */
export function localDateAtHour(d: LocalDate, hour: number): Date {
  const [y, m, day] = parts(d);
  return new Date(y, m - 1, day, hour);
}

/** 월요일 0 ~ 일요일 6 */
export function weekdayMon0(d: LocalDate): number {
  const [y, m, day] = parts(d);
  return (new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7;
}

/** 일요일 0 ~ 토요일 6. 한국과 일본 달력처럼 일요일에 시작하는 주에 쓴다 */
export function weekdaySun0(d: LocalDate): number {
  return (weekdayMon0(d) + 1) % 7;
}
