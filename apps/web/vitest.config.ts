import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    // 기기 시간대가 화면에 보이는 테스트가 있어, 실행하는 곳(CI는 UTC)과 상관없이 한국 시간으로 돈다
    env: { TZ: "Asia/Seoul" },
    setupFiles: ["./src/test/setup.ts"],
    exclude: ["e2e/**", "node_modules/**"],
    css: { modules: { classNameStrategy: "non-scoped" } },
    // next-intl은 확장자 없이 next/server를 가져와 Node ESM이 풀지 못한다. Vite가 묶어 풀게 한다
    server: { deps: { inline: ["next-intl"] } },
  },
});
