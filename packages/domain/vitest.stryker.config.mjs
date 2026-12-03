import { configDefaults, defineConfig } from "vitest/config";

// Stryker 전용. 평소 테스트(vitest run)는 이 파일을 읽지 않는다.
// boundaries.test.ts는 ESLint 설정을 검사할 뿐 src 동작과 무관해 뺀다.
// fast-check 시드를 고정해 같은 뮤턴트가 실행마다 다르게 판정되지 않게 한다.
export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, "test/boundaries.test.ts"],
    setupFiles: ["test/stryker.setup.ts"],
  },
});
