/**
 * Capacitor로 감싼 모바일 앱 안에서 도는가. 앱의 탭 바는 브라우저와 달리 늘 보여야 하므로 화면이 이것으로 브라우저 전용 동작을 끈다.
 * Capacitor 플러그인을 가져오지 않고, Capacitor가 웹뷰에 심는 전역만 본다. 서버에서는 거짓이다.
 */
export const inNativeShell = (): boolean =>
  typeof window !== "undefined" && (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() === true;
