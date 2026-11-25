import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    exclude: ["e2e/**", "node_modules/**"],
    css: { modules: { classNameStrategy: "non-scoped" } },
    // next-intl은 확장자 없이 next/server를 가져와 Node ESM이 풀지 못한다. Vite가 묶어 풀게 한다
    server: { deps: { inline: ["next-intl"] } },
  },
});
