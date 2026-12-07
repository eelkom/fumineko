// @vitest-environment node
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

// 웹의 실제 eslint.config.mjs로 검사한다(vitest는 apps/web에서 돈다)
const eslint = new ESLint();
const messages = async (code: string, filePath: string) => {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).filter((m) => m.ruleId === "@typescript-eslint/no-restricted-imports").map((m) => m.message);
};
const ROOT = 'import { messages } from "@fumineko/i18n";\nexport const m = messages;\n';

// ESLint 설정과 플러그인을 처음 불러오는 데 몇 초 걸린다. 그 시간은 준비 단계가 맡고, 각 검사는 기본 제한 시간 안에 끝난다
beforeAll(async () => {
  await messages(ROOT, "src/shared/probe.ts");
}, 60_000);

describe("AC-1 화면 코드는 세 언어 문구를 모두 불러오는 진입점을 가져오지 않는다", () => {
  it("AC-1 화면 코드의 진입점 import는 막는다", async () => {
    expect(await messages(ROOT, "src/features/today/probe.tsx")).toHaveLength(1);
    expect(await messages(ROOT, "src/app/[lang]/app/probe.tsx")).toHaveLength(1);
    expect(await messages(ROOT, "src/shared/probe.ts")).toHaveLength(1);
  });

  it("AC-1 Node용 문구 입구 import도 막는다", async () => {
    expect(await messages('import { messages } from "@fumineko/i18n/node";\nexport const m = messages;\n', "src/features/today/probe.tsx")).toHaveLength(1);
  });

  it("AC-1 진입점을 가져오도록 허용한 파일을 거쳐 들어오는 길도 막는다", async () => {
    expect(await messages('import config from "@/i18n/request";\nexport { config };\n', "src/features/today/probe.tsx")).toHaveLength(1);
    expect(await messages('import { manifestFor } from "@/seo/manifest";\nexport { manifestFor };\n', "src/shared/probe.ts")).toHaveLength(1);
    expect(await messages('import { renderWithIntl } from "@/test/renderWithIntl";\nexport { renderWithIntl };\n', "src/shared/probe.ts")).toHaveLength(1);
  });

  it("AC-1 type import와 /locales·/error-messages는 통과한다", async () => {
    const code = [
      'import type { Messages } from "@fumineko/i18n";',
      'import { LOCALES } from "@fumineko/i18n/locales";',
      'import { ERROR_MESSAGES } from "@fumineko/i18n/error-messages";',
      "export type M = Messages;",
      "export const all = [LOCALES, ERROR_MESSAGES];",
    ].join("\n");
    expect(await messages(code, "src/features/today/probe.tsx")).toEqual([]);
  });

  it("AC-1 서버에서만 도는 파일과 테스트는 진입점을 가져온다", async () => {
    expect(await messages(ROOT, "src/i18n/request.ts")).toEqual([]);
    expect(await messages(ROOT, "src/seo/manifest.ts")).toEqual([]);
    expect(await messages(ROOT, "src/app/[lang]/manifest.webmanifest/route.ts")).toEqual([]);
    expect(await messages(ROOT, "src/features/today/probe.test.ts")).toEqual([]);
  });
});

const sdkMessages = async (code: string, filePath: string) => {
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).filter((m) => m.ruleId === "no-restricted-imports").map((m) => m.message);
};

describe("화면 코드는 약관 원문 묶음을 가져오지 않는다", () => {
  const LEGAL_ROOT = 'import { LEGAL_SOURCES } from "@fumineko/legal";\nexport const s = LEGAL_SOURCES;\n';

  it("약관 패키지 진입점은 막고 /versions는 통과한다", async () => {
    expect(await messages(LEGAL_ROOT, "src/shared/probe.tsx")).toHaveLength(1);
    expect(await messages('import { LEGAL_PATHS } from "@fumineko/legal/versions";\nexport const p = LEGAL_PATHS;\n', "src/shared/probe.tsx")).toEqual([]);
  });

  it("약관 페이지를 그리는 서버 컴포넌트는 진입점을 가져온다", async () => {
    expect(await messages(LEGAL_ROOT, "src/features/legal/LegalDocument.tsx")).toEqual([]);
  });
});

describe("분석·오류 수집 SDK는 바깥 서비스 입구에서만 가져온다", () => {
  it.each([
    'import posthog from "posthog-js";',
    'import posthog from "posthog-js/dist/module.slim.no-external";',
    'import * as Sentry from "@sentry/nextjs";',
    'import * as Sentry from "@sentry/nextjs/config";',
  ])("화면 코드의 %s 는 막는다", async (code) => {
    expect(await sdkMessages(`${code}\nexport const sdk = [${code.includes("Sentry") ? "Sentry" : "posthog"}];\n`, "src/features/today/probe.tsx")).toHaveLength(1);
  });

  it.each(["src/platform/analytics/probe.ts", "src/platform/sentry/probe.ts", "src/instrumentation.ts", "src/instrumentation-client.ts", "next.config.ts"])(
    "%s 에서는 가져온다",
    async (filePath) => {
      expect(await sdkMessages('import * as Sentry from "@sentry/nextjs";\nexport const sdk = Sentry;\n', filePath)).toEqual([]);
    },
  );
});

describe("웹 앱 층 방향", () => {
  const layerMessages = async (code: string, filePath: string) => {
    const [result] = await eslint.lintText(code, { filePath });
    return (result?.messages ?? []).filter((m) => m.ruleId === "import/no-restricted-paths");
  };
  const importOf = (specifier: string) => `import * as m from "${specifier}";\nexport { m };\n`;

  it("기능은 다른 기능을 가져오지 않고, 제 기능과 아래 층은 가져온다", async () => {
    expect(await layerMessages(importOf("@/features/me/MyPage"), "src/features/today/probe.tsx")).toHaveLength(1);
    expect(await layerMessages(importOf("../me/MyPage"), "src/features/today/probe.tsx")).toHaveLength(1);
    expect(await layerMessages(importOf("@/features/today/TodayScreen"), "src/features/today/probe.tsx")).toEqual([]);
    expect(await layerMessages(importOf("@/entities/pet/Pet"), "src/features/today/probe.tsx")).toEqual([]);
  });

  it("아래 층은 위 층을 가져오지 않는다", async () => {
    expect(await layerMessages(importOf("@/features/today/TodayScreen"), "src/entities/pet/probe.ts")).toHaveLength(1);
    expect(await layerMessages(importOf("@/entities/pet/Pet"), "src/store/probe.ts")).toHaveLength(1);
    expect(await layerMessages(importOf("@/store/AppStoreProvider"), "src/platform/probe.ts")).toHaveLength(1);
    expect(await layerMessages(importOf("@/store/AppStoreProvider"), "src/shared/lib/probe.ts")).toHaveLength(1);
    expect(await layerMessages(importOf("@/seo/siteUrl"), "src/shared/lib/probe.ts")).toHaveLength(1);
    expect(await layerMessages(importOf("@/platform/analytics"), "src/i18n/probe.ts")).toHaveLength(1);
  });

  it("위 층은 아래 층을 건너뛰어 가져오고, 테스트는 층을 검사하지 않는다", async () => {
    expect(await layerMessages(importOf("@/shared/lib/colors"), "src/features/today/probe.tsx")).toEqual([]);
    expect(await layerMessages(importOf("@/platform/analytics"), "src/store/probe.ts")).toEqual([]);
    expect(await layerMessages(importOf("@/features/me/MyPage"), "src/features/today/probe.test.tsx")).toEqual([]);
  });
});
