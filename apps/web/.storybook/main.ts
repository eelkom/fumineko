import type { StorybookConfig } from "@storybook/nextjs-vite";

/** 컴포넌트 카탈로그. 캐릭터 컴포넌트부터 둔다(ADR 0006). 시각 회귀는 화면이 안정된 뒤 붙인다 */
const config: StorybookConfig = {
  framework: "@storybook/nextjs-vite",
  stories: ["../src/**/*.stories.tsx"],
  addons: ["@storybook/addon-a11y"],
  core: { disableTelemetry: true },
};

export default config;
