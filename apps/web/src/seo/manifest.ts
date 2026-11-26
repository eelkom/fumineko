import { messages } from "@nobinobi/i18n";
import type { Locale } from "@nobinobi/i18n/locales";
import { ColorBg } from "@nobinobi/tokens";
import type { MetadataRoute } from "next";

/**
 * 언어마다 내는 웹 앱 매니페스트. 홈 화면에 추가하면 그 언어의 웹 앱으로 바로 연다.
 * id와 scope는 세 언어가 같아 하나의 앱으로 설치되고, 설치한 뒤 언어를 바꿔도 앱 안에 머문다.
 * 세 언어 문구를 모두 불러오므로 서버에서만 쓴다.
 */
export function manifestFor(lang: Locale): MetadataRoute.Manifest {
  const { meta } = messages[lang];
  return {
    id: "/app",
    lang,
    name: meta.name,
    short_name: meta.name,
    description: meta.description,
    start_url: `/${lang}/app`,
    scope: "/",
    display: "standalone",
    background_color: ColorBg,
    theme_color: ColorBg,
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
