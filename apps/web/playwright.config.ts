import { defineConfig, devices } from "@playwright/test";

/**
 * 세션마다 다른 포트를 쓰려면 `E2E_PORT`를 준다. 여러 세션이 한 기기에서 E2E를 돌리면 서로의 서버에 붙지 않게 나눈다
 */
const PORT = Number(process.env.E2E_PORT || 3100);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) throw new Error(`E2E_PORT는 1024~65535 정수여야 한다: ${process.env.E2E_PORT}`);
/** 검색 파일과 head가 절대 주소를 내는지 보려고 E2E 빌드에 공개 주소를 준다 */
export const SITE_URL = `http://localhost:${PORT}`;

/**
 * 웹 E2E. 개발 서버가 아니라 프로덕션 빌드를 띄워 실제 응답 헤더와 번들로 확인한다.
 * 브라우저 바이너리가 필요해서 기본 test에는 넣지 않고 `pnpm --filter @fumineko/web e2e`로 돌린다.
 * CI에서는 ci.yml의 e2e job이 돌린다. `@core` 태그를 붙인 핵심 검사만 필수이고 나머지는 비필수다.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // CI에서만 한 번 다시 돌린다. 재시도로 통과해도 실패한 시도의 trace가 남아 CI가 흔들림으로 알린다
  retries: process.env.CI ? 1 : 0,
  // test.only가 커밋되면 CI가 그 하나만 돌고 초록으로 끝나므로 막는다
  forbidOnly: !!process.env.CI,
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
    url: `http://localhost:${PORT}/ko/app`,
    // E2E 빌드는 프로덕션 빌드라, 키가 있으면 실제 분석과 오류 수집으로 보낸다. 비워서 막는다.
    // 로그인 키도 비워 어느 폴더에서나 로그인 없는 화면(CI와 같다)을 시험한다
    env: {
      NEXT_PUBLIC_SITE_URL: SITE_URL,
      NEXT_PUBLIC_POSTHOG_KEY: "",
      NEXT_PUBLIC_SENTRY_DSN: "",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
    },
    // 포트에 이미 서버가 있으면 붙지 않고 실패한다. 다른 작업 폴더나 낡은 빌드의 서버를 시험하지 않게 하려는 것이다.
    // 직접 띄운 서버를 다시 쓰려면 `E2E_REUSE=1`을 준다(CI에서는 쓰지 않는다)
    reuseExistingServer: !process.env.CI && process.env.E2E_REUSE === "1",
    timeout: 180_000,
  },
});
