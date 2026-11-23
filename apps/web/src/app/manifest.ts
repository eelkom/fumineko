import { messages } from "@nobinobi/i18n";
import { ColorBg } from "@nobinobi/tokens";
import type { MetadataRoute } from "next";

/**
 * 홈 화면에 추가하면 웹 앱으로 바로 연다. 매니페스트는 사이트에 하나라 기본 언어로 둔다.
 * 언어별 매니페스트는 설치 안내를 만들 때 함께 정한다.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: messages.ko.meta.name,
    short_name: messages.ko.meta.name,
    description: messages.ko.meta.description,
    start_url: "/ko/app",
    display: "standalone",
    background_color: ColorBg,
    theme_color: ColorBg,
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
