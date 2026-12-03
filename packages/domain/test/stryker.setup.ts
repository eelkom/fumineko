import fc from "fast-check";

// vitest.stryker.config.mjs만 불러온다. 속성 테스트의 입력을 실행마다 같게 둔다.
fc.configureGlobal({ seed: 20261203 });
