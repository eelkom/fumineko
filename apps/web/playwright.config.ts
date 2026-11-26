import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
/** 검색 파일과 head가 절대 주소를 내는지 보려고 E2E 빌드에 공개 주소를 준다 */
export const SITE_URL = `http://localhost:${PORT}`;

/**
 * 웹 E2E. 개발 서버가 아니라 프로덕션 빌드를 띄워 실제 응답 헤더와 번들로 확인한다.
 * 브라우저 바이너리가 필요해서 기본 test에는 넣지 않고 `pnpm --filter @nobinobi/web e2e`로 돌린다.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    trace: "retain-on-failure",
    // 모든 E2E를 움직임 줄이기로 돌린다. 애니메이션 도중에 axe가 돌면 반투명해진 글자를 낮은 대비로 잘못 잡기 때문이다
    reducedMotion: "reduce",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }, { name: "mobile", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: `pnpm next build && pnpm next start -p ${PORT}`,
    url: `http://localhost:${PORT}/ko`,
    // E2E 빌드는 프로덕션 빌드라, 키가 있으면 실제 분석과 오류 수집으로 보낸다. 비워서 막는다
    env: { NEXT_PUBLIC_SITE_URL: SITE_URL, NEXT_PUBLIC_POSTHOG_KEY: "", NEXT_PUBLIC_SENTRY_DSN: "" },
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
