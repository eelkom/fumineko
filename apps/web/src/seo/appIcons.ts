import type { MetadataRoute } from "next";

/**
 * 홈 화면과 설치 화면의 아이콘. 그림은 docs/design/design-system.md의 앱 아이콘을 따른다.
 * maskable은 같은 가운데에서 그림을 78%로 줄여 가장 작은 원형 마스크(반지름 40%) 안에 얼굴이 들어온다.
 */
export const APP_ICONS = [
  { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
  { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
  { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
] as const satisfies MetadataRoute.Manifest["icons"];

/** 브라우저 탭 아이콘. 가장 작은 매니페스트 아이콘을 쓴다 */
export const FAVICON = { url: "/icon-192.png", sizes: "192x192", type: "image/png" } as const;

/** iPhone 홈 화면 아이콘(180px). iOS는 매니페스트 아이콘보다 이것을 먼저 쓴다 */
export const APPLE_TOUCH_ICON = "/apple-touch-icon.png";
