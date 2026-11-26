import tsPlugin from "@typescript-eslint/eslint-plugin";
import parser from "@typescript-eslint/parser";

// 깨지면 큰 사고가 나는 경계만 막는다. 취향이나 스타일 규칙은 더하지 않는다.
const restricted = (extra = []) => ({
  patterns: [
    ...extra,
    { group: ["**/apps/*", "@fumineko/web", "@fumineko/mobile", "@fumineko/server"], message: "앱끼리, 패키지에서 앱을 가져오지 않는다." },
    { group: ["@fumineko/*/src/*", "@fumineko/*/generated/*"], message: "패키지는 진입점으로만 가져온다." },
  ],
});

const supabase = { group: ["@supabase/*"], message: "Supabase SDK는 src/platform/supabase/ 안에서만 쓴다. AuthService·SyncRepository로 묻는다." };
const billing = { group: ["react-native-purchases*"], message: "결제 SDK는 src/billing/ 안에서만 쓴다. BillingService로 묻는다." };
const observability = {
  group: ["posthog-js", "posthog-js/*", "posthog-react-native", "@sentry/*"],
  message: "분석·오류 수집 SDK는 src/platform/ 안과 instrumentation 파일에서만 쓴다. analytics.track과 reportError로 남긴다.",
};

/** 분석·오류 수집 SDK를 가져와도 되는 곳: 바깥 서비스 입구와 프레임워크가 정한 계측·설정 파일 */
const OBSERVABILITY_FILES = ["src/platform/**", "src/instrumentation.ts", "src/instrumentation-client.ts", "next.config.ts"];

const dateKeyFromIso = {
  selector: "CallExpression[callee.property.name='slice'][callee.object.callee.property.name='toISOString']",
  message: "UTC 날짜를 잘라 쓰지 않는다. 날짜 판정은 @fumineko/domain의 toLocalDate를 쓴다.",
};

/** @type {import("eslint").Linter.Config[]} */
export const boundaries = [
  {
    rules: {
      "no-restricted-imports": ["error", restricted([supabase, billing, observability])],
      "no-restricted-syntax": ["error", dateKeyFromIso],
    },
  },
  { files: OBSERVABILITY_FILES, rules: { "no-restricted-imports": ["error", restricted([supabase, billing])] } },
  { files: ["src/platform/supabase/**"], rules: { "no-restricted-imports": ["error", restricted([billing])] } },
  { files: ["src/billing/**"], rules: { "no-restricted-imports": ["error", restricted([supabase, observability])] } },
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** 상대 경로와 선언한 의존성(그 하위 진입점 포함, 예: zod/mini)만 통과시키는 패턴. 하위 경로에서 ..로 빠져나가는 것도 막는다 */
const onlyDeclared = (names) => ({
  regex: `^(?!\\.{1,2}/${names.map((name) => `|${escapeRegex(name)}(/(?![\\s\\S]*\\.\\.)|$)`).join("")})`,
  caseSensitive: true,
  message: `package.json에 선언한 의존성(${names.join(", ") || "없음"})과 상대 경로만 가져온다.`,
});

const noDynamicImport = { selector: "ImportExpression", message: "패키지 src에서는 동적 import를 쓰지 않는다." };

/**
 * 패키지용 경계. src는 dependencies만, test는 devDependencies까지 가져올 수 있다.
 * 패키지 밖으로 나가는 상대 경로는 tsconfig의 rootDir이 막는다.
 * @param {{ dependencies?: Record<string, string>, devDependencies?: Record<string, string> }} pkg
 * @returns {import("eslint").Linter.Config[]}
 */
export function packageBoundaries(pkg) {
  const deps = Object.keys(pkg.dependencies ?? {});
  const devDeps = Object.keys(pkg.devDependencies ?? {});
  return [
    {
      files: ["**/*.ts"],
      languageOptions: { parser },
      plugins: { "@typescript-eslint": tsPlugin },
      // /// <reference types="node" /> 한 줄이 tsconfig의 types: []를 무력하게 만든다
      rules: { "@typescript-eslint/triple-slash-reference": ["error", { lib: "never", path: "never", types: "never" }] },
    },
    {
      files: ["src/**"],
      rules: {
        "no-restricted-imports": ["error", restricted([onlyDeclared(deps)])],
        "no-restricted-syntax": ["error", dateKeyFromIso, noDynamicImport],
      },
    },
    { files: ["test/**"], rules: { "no-restricted-imports": ["error", restricted([onlyDeclared([...deps, ...devDeps])])] } },
  ];
}
