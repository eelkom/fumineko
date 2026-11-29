import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";
import { boundaries } from "@fumineko/config/eslint";

/**
 * 문구 패키지와 약관 패키지 진입점은 세 언어 문구나 원문을 모두 불러온다. 화면 코드가 이것을 가져오면 브라우저 번들에 다 실리므로,
 * 서버에서만 도는 파일과 테스트 밖에서는 막는다. 언어 목록은 /locales, 오류 문구는 /error-messages, 타입은 type import로 쓴다.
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
  // 약관 페이지를 그리는 서버 컴포넌트는 원문을 읽는다(async 서버 컴포넌트라 화면 코드가 가져올 수 없다)
  ignores: [...SERVER_ONLY.map((s) => s.file), "src/features/legal/LegalDocument.tsx", "**/*.test.*", "**/testUtils.*"],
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

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...boundaries,
  noAllMessagesInBrowser,
  globalIgnores([".next/**", "next-env.d.ts"]),
]);
