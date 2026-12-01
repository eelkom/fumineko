import { isLocalDate, type LocalDate } from "@fumineko/domain";

/**
 * 웹 앱 안의 이동 주소. 웹 앱 탭 사이는 저장소를 다시 열지 않도록 클라이언트에서 옮기는데,
 * next-intl의 내비게이션은 첫 진입 번들을 키워 Next 링크를 쓰고 언어 경로를 여기서 붙인다.
 */
/** 하단 내비의 탭 화면 */
export type AppTab = "/app" | "/app/report" | "/app/me";
/** 후미 탭에서 화면 이동으로 여는 화면(하단 내비 없이 뒤로 버튼) */
export type AppSubScreen = "/app/me/settings" | "/app/me/replies" | "/app/me/envelopes";
export type AppScreen = AppTab | AppSubScreen;
export const APP_TABS: readonly AppTab[] = ["/app", "/app/report", "/app/me"];
/** 언어를 뗀 경로가 하단 내비의 탭 화면인가 */
export const isAppTab = (path: string): path is AppTab => (APP_TABS as readonly string[]).includes(path);
export const appPath = (locale: string, screen: AppScreen) => `/${locale}${screen}`;

/** 오늘 화면에서 처음 고를 날을 넘기는 쿼리 */
export const DATE_PARAM = "date";
export const todayOnDatePath = (locale: string, date: LocalDate) => `${appPath(locale, "/app")}?${DATE_PARAM}=${date}`;
/** 쿼리 값이 맞는 날짜일 때만 돌려준다 */
export const readDateParam = (value: string | null): LocalDate | undefined =>
  value && isLocalDate(value) ? value : undefined;
