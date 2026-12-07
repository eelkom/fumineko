import type { Viewport } from "next";
import { isAppBuild } from "@/platform/buildTarget";

/**
 * 모든 화면의 뷰포트. viewportFit cover가 있어야 홈 화면 웹 앱이 화면 끝까지 그려질 때
 * env(safe-area-inset-*)이 홈 막대와 노치 높이를 돌려준다. 없으면 0이라 아래 내비가 홈 막대 자리에 눌린다.
 * 브라우저는 도구 막대가 펼쳐져 아래를 맡는 동안 값이 0이고, 막대가 줄어들면 홈 막대 높이가 되어 내비가 그만큼 띄워진다. 모든 화면은 단 폭(--space-column) 안에 있어 가로 화면의 노치 쪽 여백에 닿지 않는다.
 */
export const webViewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

/** 앱 빌드의 뷰포트. 확대를 막는다 */
export const nativeShellViewport: Viewport = { ...webViewport, maximumScale: 1, userScalable: false };

/** 루트 레이아웃이 내보내는 값. 빌드 대상(isAppBuild)에 따라 고른다 */
export const rootViewport: Viewport = isAppBuild ? nativeShellViewport : webViewport;
