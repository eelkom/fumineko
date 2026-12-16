import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { isAppBuild } from "./src/platform/buildTarget";
import { isServerOnlyKey } from "./src/platform/supabase/publicKey";

// 공개 키 자리에 서버 전용 키가 오면 공개 JS에 박히므로 빌드를 멈춘다. 값은 오류에 싣지 않는다
if (isServerOnlyKey(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "")) {
  throw new Error("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a server-only key (sb_secret_ or service_role). Use the publishable key (sb_publishable_).");
}

// 앱 안 화면의 주소는 앱 밖에서 열리지 않아, 공개 웹 주소 없이 묶으면 공유 링크가 깨진다(build:app이 넣는다)
if (isAppBuild && !process.env.NEXT_PUBLIC_SITE_URL) {
  throw new Error("The app build needs NEXT_PUBLIC_SITE_URL (the public web origin) for share links. Build with pnpm build:app.");
}

/**
 * 웹 앱 첫 화면 아래 경로. 기록을 보는 개인 화면이라 검색에서 뺀다(robots.txt가 아니라 응답 헤더로).
 * 첫 화면(`/:lang/app`)은 공개 첫 페이지 자리라 검색에 낸다. 서버가 그리는 첫 화면에는 기록이 없다(기록은 브라우저에 있다).
 */
export const APP_PATH = "/:lang/app/:path+";

/**
 * 웹에만 있는 경로는 파일 이름이 `*.web.tsx`다. 앱용 정적 빌드는 이 이름을 읽지 않는다.
 * 없는 주소를 언어 레이아웃의 not-found로 보내는 `[...rest]`는 정적 내보내기가 만들 경로가 없어 빌드를 막으므로 여기 둔다
 */
const WEB_ONLY_EXTENSIONS = ["web.tsx"];

/**
 * 앱(Capacitor)에 묶는 정적 빌드(`build:app`). 서버 없이 페이지마다 폴더의 index.html로 내보내고, proxy와 응답 헤더는 쓰지 않는다.
 * 웹에만 필요한 것은 내보낸 뒤 `scripts/app-export.mjs`가 지운다
 */
export const appExport: NextConfig = {
  output: "export",
  trailingSlash: true,
  pageExtensions: ["tsx", "ts"],
  // 로그인(Supabase, Google iOS 클라이언트 ID), 분석(PostHog), 오류 수집(Sentry) 키는 이 기기의 .env 값을 그대로 쓴다.
  // 앱에서 온 것은 environment와 deploy_env `app`으로 웹과 나눠 본다(src/platform/sentry/options.ts, analytics/posthog.ts)
};

export const webOnly: NextConfig = {
  pageExtensions: [...WEB_ONLY_EXTENSIONS, "tsx", "ts"],
  // 앱 빌드에서만 쓰는 컴포넌트와 CSS는 웹 빌드에서 빈 모듈로 바꿔 웹 첫 진입에 싣지 않는다
  turbopack: {
    resolveAlias: {
      "@/platform/RememberAppLocale": "./src/platform/RememberAppLocale.web.ts",
      "@/platform/nativeShell.css": "./src/platform/nativeShell.web.css",
      "@/platform/LockScrollWhenFits": "./src/platform/LockScrollWhenFits.web.ts",
      "@/platform/launchCover/LaunchReady": "./src/platform/launchCover/LaunchReady.web.ts",
      "@/platform/haptics": "./src/platform/haptics.web.ts",
      "@/platform/newsAlert/localAlerts": "./src/platform/newsAlert/localAlerts.web.ts",
      "@/platform/billing/service": "./src/platform/billing/service.web.ts",
      "@/features/newsAlert/NewsAlertScheduler": "./src/features/newsAlert/NewsAlertScheduler.web.ts",
      "@/features/appUpdate/AppUpdateGate": "./src/features/appUpdate/AppUpdateGate.web.ts",
      "@/platform/widget/widgetBridge": "./src/platform/widget/widgetBridge.web.ts",
      "@/platform/appIcon/appIconBridge": "./src/platform/appIcon/appIconBridge.web.ts",
      "@/features/legal/LegalSheet": "./src/features/legal/LegalSheet.web.ts",
      "@/features/widget/WidgetSync": "./src/features/widget/WidgetSync.web.ts",
      "@/features/appIcon/ResetAppIcon": "./src/features/appIcon/ResetAppIcon.web.ts",
      "@/platform/backButton/AndroidBackButton": "./src/platform/backButton/AndroidBackButton.web.ts",
      "@/platform/widgetLink/OpenWidgetLink": "./src/platform/widgetLink/OpenWidgetLink.web.ts",
    },
  },
  async headers() {
    return [{ source: APP_PATH, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

const config: NextConfig = {
  ...(isAppBuild ? appExport : webOnly),
  reactStrictMode: true,
  /** `next dev`가 AGENTS.md에 영어 관리 블록을 써 넣지 않게 한다. 같은 안내는 apps/web/AGENTS.md에 있다. */
  agentRules: false,
  transpilePackages: ["@fumineko/analytics", "@fumineko/domain", "@fumineko/i18n", "@fumineko/legal", "@fumineko/tokens"],
};

/**
 * 문구 JSON을 빌드 때 미리 컴파일해 브라우저 번들에서 ICU 파서를 뺀다(첫 진입 JS 예산).
 * 경로는 @fumineko/i18n의 문구 폴더이고, 그 패키지가 JSON import 속성을 두지 않는 이유도 이 설정이다.
 */
const withIntl = createNextIntlPlugin({
  requestConfig: "./src/i18n/request.ts",
  experimental: {
    messages: { path: "../../packages/i18n/messages", format: "json", locales: "infer", precompile: true },
  },
});

/**
 * Sentry 빌드 설정(조직 nobinobi, 프로젝트 nobinobi-web, US). 소스맵은 SENTRY_AUTH_TOKEN이 있는 빌드에서만 올리고,
 * 올린 뒤(올리지 않았어도) 브라우저용 소스맵은 빌드 결과에서 지워 공개하지 않는다. 토큰이 없으면 올리기를 건너뛰고 빌드는 그대로 된다.
 * 트레이싱과 세션 녹화 코드는 번들에서 뺀다.
 * 조직과 프로젝트 이름은 Sentry에 만든 실제 이름이라 앱 이름과 따로 두고, Sentry에서 이름을 바꿀 때 함께 바꾼다.
 */
export default withSentryConfig(withIntl(config), {
  org: "nobinobi",
  project: "nobinobi-web",
  ...(process.env.SENTRY_AUTH_TOKEN && { authToken: process.env.SENTRY_AUTH_TOKEN }),
  sentryUrl: "https://sentry.io/",
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: { deleteSourcemapsAfterUpload: true },
  routeManifestInjection: false,
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    excludeTracing: true,
    excludeReplayIframe: true,
    excludeReplayShadowDom: true,
    excludeReplayWorker: true,
  },
});
