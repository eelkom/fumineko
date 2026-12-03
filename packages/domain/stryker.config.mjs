// 뮤테이션 테스트(StrykerJS). 도메인 규칙 함수만 대상으로 하고 스키마·진입점·주입 타입은 뺀다.
// CI는 PR에서 바뀐 파일만 --mutate로 넘겨 돌린다. 로컬 전체 실행: pnpm --filter @fumineko/domain mutation
/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  testRunner: "vitest",
  vitest: { configFile: "vitest.stryker.config.mjs" },
  coverageAnalysis: "perTest",
  mutate: ["src/**/*.ts", "!src/schema.ts", "!src/index.ts", "!src/deps.ts", "!src/repository.ts"],
  // CI 러너(2 vCPU, 약 7GB)와 8GB 로컬 기기에 맞춘다
  concurrency: 2,
  incremental: false,
  reporters: ["clear-text", "progress", "json", "html"],
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  htmlReporter: { fileName: "reports/mutation/mutation.html" },
  tempDirName: ".stryker-tmp",
  cleanTempDir: "always",
};
