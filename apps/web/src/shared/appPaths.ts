import { localDateSchema, type LocalDate } from "@fumineko/domain";

/**
 * 웹 앱 안의 이동 주소. 웹 앱 탭 사이는 저장소를 다시 열지 않도록 클라이언트에서 옮기는데,
 * next-intl의 내비게이션은 첫 진입 번들을 키워 Next 링크를 쓰고 언어 경로를 여기서 붙인다.
 */
export type AppScreen = "/app" | "/app/report" | "/app/me";
export const appPath = (locale: string, screen: AppScreen) => `/${locale}${screen}`;

/** 오늘 화면에서 처음 고를 날을 넘기는 쿼리 */
export const DATE_PARAM = "date";
export const todayOnDatePath = (locale: string, date: LocalDate) => `${appPath(locale, "/app")}?${DATE_PARAM}=${date}`;
/** 쿼리 값이 맞는 날짜일 때만 돌려준다 */
export const readDateParam = (value: string | null): LocalDate | undefined =>
  value && localDateSchema.safeParse(value).success ? value : undefined;

/** 리포트의 보기. 주간이 기본이고 월간은 `?view=month` */
export type ReportView = "week" | "month";
export const REPORT_VIEW_PARAM = "view";
/** `month`가 아니면 모두 주간으로 본다 */
export const readReportView = (value: string | null): ReportView => (value === "month" ? "month" : "week");
