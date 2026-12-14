import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

const PORT = Number(process.env.E2E_PORT || 3100);
/** figma.spec이 앱 대상만 고르게 한다. 설정 파일은 테스트 작업자보다 먼저 읽혀 작업자에게도 전해진다 */
process.env.E2E_BUILD = "app";

/**
 * 앱에서만 열리는 화면(단골 결제)의 Figma 대조. 웹 빌드 대신 앱용 정적 빌드(`build:app`)를 띄우고,
 * 화면을 열기 전에 iOS 앱처럼 보이는 가짜 결제 플러그인을 넣는다(`e2e/figma/appBridge.ts`).
 * `pnpm --filter @fumineko/web e2e:app`로 돌린다. 웹 E2E와 같은 `.next`·`out`을 쓰므로 함께 돌리지 않는다
 */
export default defineConfig({
  ...base,
  testMatch: "figma.spec.ts",
  projects: [base.projects![0]!],
  webServer: {
    command: `pnpm build:app && node scripts/serve-app-export.mjs out ${PORT}`,
    url: `http://localhost:${PORT}/ko/app/`,
    env: {
      NEXT_PUBLIC_POSTHOG_KEY: "",
      NEXT_PUBLIC_SENTRY_DSN: "",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    },
    reuseExistingServer: !process.env.CI && process.env.E2E_REUSE === "1",
    timeout: 240_000,
  },
});
