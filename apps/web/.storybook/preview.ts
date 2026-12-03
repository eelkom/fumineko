import type { Preview } from "@storybook/nextjs-vite";
import { fontVariables } from "../src/app/fonts";
import "../src/app/globals.css";

// 앱은 글꼴 변수를 <html>에 단다(app/[lang]/layout.tsx). 스토리도 같은 글꼴로 줄바꿈을 보도록 같은 자리에 단다
document.documentElement.classList.add(...fontVariables.split(" "));

const preview: Preview = {
  parameters: {
    a11y: { test: "error" },
    layout: "centered",
  },
};

export default preview;
