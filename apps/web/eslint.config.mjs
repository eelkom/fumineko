import { readdirSync } from "node:fs";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";
import { boundaries } from "@fumineko/config/eslint";

/**
 * 문구 패키지와 약관 패키지 진입점은 세 언어 문구나 원문을 모두 불러온다. 화면 코드가 이것을 가져오면 브라우저 번들에 다 실리므로,
 * 서버에서만 도는 파일과 테스트·스토리(앱 번들에 실리지 않는다) 밖에서는 막는다. 언어 목록은 /locales, 오류 문구는 /error-messages, 타입은 type import로 쓴다.
 * 공용 no-restricted-imports(경계 규칙)를 덮지 않도록 다른 규칙 이름을 쓴다.
 */
// 진입점을 가져와도 되는 곳: 서버에서만 도는 파일과 테스트 도구. 파일 경로와 import 경로를 한 곳에 둔다
const SERVER_ONLY = [
  { file: "src/i18n/request.ts", specifier: "@/i18n/request" },
  { file: "src/seo/manifest.ts", specifier: "@/seo/manifest" },
  // 언어 폴더 이름([lang])은 glob에서 문자 묶음으로 읽혀 *로 쓴다
  { file: "src/app/*/manifest.webmanifest/route.ts", specifier: "@/app/*/manifest.webmanifest/route" },
  { file: "src/test/**", specifier: "@/test/*" },
];

const noAllMessagesInBrowser = {
  files: ["src/**"],
  // 약관 쪽 페이지를 그리는 서버 컴포넌트는 원문과 문구를 읽는다(async 서버 컴포넌트라 화면 코드가 가져올 수 없다)
  ignores: [...SERVER_ONLY.map((s) => s.file), "src/features/legal/LegalDocument.tsx", "src/features/legal/LicensesDocument.tsx", "**/*.test.*", "**/testUtils.*", "**/*.stories.*"],
  rules: {
    "@typescript-eslint/no-restricted-imports": [
      "error",
      {
        paths: [
          {
            name: "@fumineko/i18n",
            allowTypeImports: true,
            message: "세 언어 문구가 브라우저 번들에 실린다. 화면 문구는 useTranslations, 언어 목록은 @fumineko/i18n/locales를 쓴다.",
          },
          {
            name: "@fumineko/legal",
            allowTypeImports: true,
            message: "약관 원문이 브라우저 번들에 실린다. 판, 시행일, 경로는 @fumineko/legal/versions를 쓴다.",
          },
        ],
        // 진입점을 가져오도록 허용한 서버 전용 파일을 거쳐 들어오는 길도 막는다
        patterns: [
          {
            group: SERVER_ONLY.map((s) => s.specifier),
            message: "서버 전용 파일과 테스트 도구는 세 언어 문구를 불러온다. 화면 코드에서 가져오지 않는다.",
          },
        ],
      },
    ],
  },
};

/**
 * 층 방향: app → features → entities → store → platform → shared·i18n. 위 층은 아래 층을 모두 가져오고, 아래 층은 위 층을 가져오지 않는다.
 * 기능끼리도 서로 가져오지 않는다. 여러 기능을 함께 그리는 통합 테스트가 있어 테스트·스토리·테스트 도구는 뺀다.
 * 앞의 두 import 규칙을 덮지 않도록 import/no-restricted-paths를 쓴다.
 */
const FEATURES = readdirSync(new URL("./src/features", import.meta.url), { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

// seo는 라우팅이 쓰는 app 층이다
const layerZone = (target, from, message) => ({
  target: `./src/${target}`,
  from: from.flatMap((f) => (f === "app" ? ["app", "seo"] : [f])).map((f) => `./src/${f}`),
  message,
});

const layerDirection = {
  files: ["src/**"],
  ignores: ["**/*.test.*", "**/*.stories.*", "src/test/**"],
  rules: {
    "import/no-restricted-paths": [
      "error",
      {
        zones: [
          ...FEATURES.map((name) => ({
            target: `./src/features/${name}`,
            from: "./src/features",
            except: [`./${name}`],
            message: "기능끼리 가져오지 않는다. 여러 기능이 함께 쓰는 것은 entities나 shared로 옮긴다.",
          })),
          layerZone("entities", ["app", "features"], "entities는 features·app을 가져오지 않는다."),
          layerZone("store", ["app", "features", "entities"], "store는 entities와 그 위 층을 가져오지 않는다."),
          layerZone("platform", ["app", "features", "entities", "store"], "platform은 store와 그 위 층을 가져오지 않는다."),
          ...["shared", "i18n"].map((bottom) =>
            layerZone(bottom, ["app", "features", "entities", "store", "platform"], `${bottom}는 바닥 층이라 다른 층을 가져오지 않는다.`),
          ),
        ],
      },
    ],
  },
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...boundaries,
  noAllMessagesInBrowser,
  layerDirection,
  globalIgnores([".next/**", "storybook-static/**", "next-env.d.ts"]),
]);
