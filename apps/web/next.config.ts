import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/** 웹 앱 경로. 기록은 개인 화면이라 검색에서 뺀다(robots.txt가 아니라 응답 헤더로). */
export const APP_PATH = "/:lang/app/:path*";

const config: NextConfig = {
  reactStrictMode: true,
  /** `next dev`가 AGENTS.md에 영어 관리 블록을 써 넣지 않게 한다. 같은 안내는 apps/web/AGENTS.md에 있다. */
  agentRules: false,
  transpilePackages: ["@nobinobi/analytics", "@nobinobi/domain", "@nobinobi/i18n", "@nobinobi/tokens"],
  async headers() {
    return [{ source: APP_PATH, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(config);
