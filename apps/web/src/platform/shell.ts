type CapacitorGlobal = { isNativePlatform?: () => boolean; getPlatform?: () => string };
const capacitor = () => (typeof window === "undefined" ? undefined : (window as { Capacitor?: CapacitorGlobal }).Capacitor);

/**
 * Capacitor로 감싼 모바일 앱 안에서 도는가. 앱의 탭 바는 브라우저와 달리 늘 보여야 하므로 화면이 이것으로 브라우저 전용 동작을 끈다.
 * Capacitor 플러그인을 가져오지 않고, Capacitor가 웹뷰에 심는 전역만 본다. 서버에서는 거짓이다.
 */
export const inNativeShell = (): boolean => capacitor()?.isNativePlatform?.() === true;

/** Android 앱 안에서 도는가. iOS 앱과 다르게 보일 화면이 이것으로 가른다 */
export const onAndroidApp = (): boolean => capacitor()?.getPlatform?.() === "android";

/** 문구에 넣는 스토어 구분. 번역 문구의 store 값으로 쓴다(play면 Google Play, 그 밖에는 App Store) */
export const storeInText = (): "play" | "app_store" => (onAndroidApp() ? "play" : "app_store");
