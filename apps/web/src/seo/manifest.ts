import { messages } from "@fumineko/i18n";
import type { Locale } from "@fumineko/i18n/locales";
import { ColorBg } from "@fumineko/tokens";
import type { MetadataRoute } from "next";
import { createTranslator } from "next-intl";
import { APP_ICONS } from "./appIcons";

/**
 * 언어마다 내는 웹 앱 매니페스트. 홈 화면에 추가하면 그 언어의 웹 앱으로 바로 연다.
 * id와 scope는 세 언어가 같아 하나의 앱으로 설치되고, 설치한 뒤 언어를 바꿔도 앱 안에 머문다.
 * 세 언어 문구를 모두 불러오므로 서버에서만 쓴다. 웹 빌드의 문구는 미리 컴파일된 값이라 번역 함수를 거쳐 꺼낸다.
 */
export function manifestFor(lang: Locale): MetadataRoute.Manifest {
  const t = createTranslator({ locale: lang, messages: messages[lang], namespace: "meta" });
  return {
    id: "/app",
    lang,
    name: t("name"),
    short_name: t("name"),
    description: t("description"),
    start_url: `/${lang}/app`,
    scope: "/",
    display: "standalone",
    background_color: ColorBg,
    theme_color: ColorBg,
    icons: APP_ICONS,
  };
}
