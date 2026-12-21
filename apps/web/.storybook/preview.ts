import type { Preview } from "@storybook/nextjs-vite";
import { fontVariables } from "../src/app/fonts";
import { JA_FONT_VARIABLES } from "../src/app/fontsJa";
import "../src/app/globals.css";

// 앱은 글꼴 변수를 <html>에 단다(app/[lang]/layout.tsx, 일본어 글꼴은 일본어 화면에만). 스토리도 같은 글꼴로 줄바꿈을 보도록 언어와 상관없이 모두 단다
document.documentElement.classList.add(...fontVariables.split(" "));
document.head.append(Object.assign(document.createElement("style"), { textContent: JA_FONT_VARIABLES }));

const preview: Preview = {
  parameters: {
    a11y: { test: "error" },
    layout: "centered",
  },
};

export default preview;
