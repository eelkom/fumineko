/**
 * 웹 앱 안의 이동 주소. 웹 앱 탭 사이는 저장소를 다시 열지 않도록 클라이언트에서 옮기는데,
 * next-intl의 내비게이션은 첫 진입 번들을 키워 Next 링크를 쓰고 언어 경로를 여기서 붙인다.
 */
/** 하단 내비의 탭 화면 */
export type AppTab = "/app" | "/app/report" | "/app/me";
/** 후미 탭에서 화면 이동으로 여는 화면(하단 내비 없이 뒤로 버튼) */
export type AppSubScreen = "/app/me/settings" | "/app/me/replies" | "/app/me/envelopes" | "/app/me/decorate" | "/app/me/decorate/box" | "/app/me/emoticons" | "/app/me/settings/icon";
export type AppScreen = AppTab | AppSubScreen;
export const APP_TABS: readonly AppTab[] = ["/app", "/app/report", "/app/me"];
/** 언어와 끝 빗금을 뗀 경로. 앱 묶음은 주소 끝에 빗금이 붙는다(`/ko/app/me/` → `/app/me`) */
export const screenPathOf = (pathname: string): string => pathname.replace(/^\/[^/]+/, "").replace(/(.)\/+$/, "$1") || "/";
/** 언어를 뗀 경로가 하단 내비의 탭 화면인가 */
export const isAppTab = (path: string): path is AppTab => (APP_TABS as readonly string[]).includes(path);
export const appPath = (locale: string, screen: AppScreen) => `/${locale}${screen}`;
/** 꾸미기 화면을 목 탭으로 여는 주소 조각. 후미 탭의 목도리 칸이 붙이고 꾸미기 화면이 읽는다 */
export const DECORATE_NECK_HASH = "#neck";
