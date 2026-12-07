/**
 * 앱(Capacitor)에 묶는 정적 빌드인가. 빌드할 때 `NEXT_PUBLIC_BUILD_TARGET=app`으로 정해지고 실행 중에는 바뀌지 않는다.
 * 빌드 때 값이라 웹 번들에는 앱 분기가 남지 않고, 정적 빌드를 브라우저로 열어도 앱 화면 그대로다.
 */
export const isAppBuild = process.env.NEXT_PUBLIC_BUILD_TARGET === "app";
