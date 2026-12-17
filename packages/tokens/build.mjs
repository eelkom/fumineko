// 디자인 토큰(DTCG JSON)에서 웹 CSS 변수와 TS 상수를 만든다. 생성물은 커밋하고 손으로 고치지 않는다.
import StyleDictionary from "style-dictionary";

const header = "생성 파일. packages/tokens/src/tokens.json을 고치고 pnpm gen을 다시 돌린다.";

// 웹은 글꼴을 next/font로 사이트 안에서 내준다. next/font는 글꼴 이름을 바꿔 CSS 변수(--font-<이름>)로 알려 주므로,
// 웹 CSS에서는 글꼴 이름 앞에 그 변수를 둔다. 변수가 없는 곳(Storybook 등)에서는 원래 이름으로 돌아간다.
const SELF_HOSTED = ["Noto Sans KR", "Noto Sans JP", "Inter Tight", "Gaegu", "Hachi Maru Pop"];
const fontVar = (name) => `--font-${name.toLowerCase().replaceAll(" ", "-")}`;
StyleDictionary.registerTransform({
  name: "fontFamily/next-font",
  type: "value",
  filter: (token) => token.$type === "fontFamily",
  transform: (token) =>
    // 여러 단어 이름은 따옴표로, 한 단어 이름(Gaegu)은 따옴표 없이 나온다
    SELF_HOSTED.reduce((value, name) => value.replace(new RegExp(`'${name}'|^${name}(?=,)`), `var(${fontVar(name)}, '${name}')`), token.$value),
});

// iOS 위젯(SwiftUI)은 색만 쓴다. 값(#RRGGBB, rgba())을 0~1 실수로 풀어 SwiftUI Color 상수로 낸다
const swiftColor = (value) => {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  const rgba = /^rgba?\(([^)]+)\)$/.exec(value);
  if (!hex && !rgba) throw new Error(`Swift로 옮길 수 없는 색: ${value}`);
  const [r, g, b, a = 1] = hex ? [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) : rgba[1].split(",").map(Number);
  const unit = (n) => Number((n / 255).toFixed(4));
  return `Color(red: ${unit(r)}, green: ${unit(g)}, blue: ${unit(b)}, opacity: ${a})`;
};
// colorInk2 → ink2. 모두 색이라 앞의 color는 뺀다
const swiftName = (name) => name.replace(/^color(.)/, (_, c) => c.toLowerCase());
StyleDictionary.registerFormat({
  name: "swiftui/colors",
  format: ({ dictionary }) =>
    [`// ${header}`, "import SwiftUI", "", "enum FuminekoColor {", ...dictionary.allTokens.map((token) => `    static let ${swiftName(token.name)} = ${swiftColor(token.$value)}`), "}", ""].join("\n"),
});

// Android 위젯(Kotlin)은 같은 색을 0xAARRGGBB 정수로 쓴다
const kotlinColor = (value) => {
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  const rgba = /^rgba?\(([^)]+)\)$/.exec(value);
  if (!hex && !rgba) throw new Error(`Kotlin으로 옮길 수 없는 색: ${value}`);
  if (hex) return `0xFF${hex[1].toUpperCase()}.toInt()`;
  const [r, g, b, a = 1] = rgba[1].split(",").map(Number);
  const bytes = [Math.round(a * 255), r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return `0x${bytes.toUpperCase()}.toInt()`;
};
StyleDictionary.registerFormat({
  name: "kotlin/colors",
  format: ({ dictionary }) =>
    [`// ${header}`, "package com.fumineko.app.generated", "", "object FuminekoColor {", ...dictionary.allTokens.map((token) => `    const val ${swiftName(token.name)} = ${kotlinColor(token.$value)}`), "}", ""].join("\n"),
});

const sd = new StyleDictionary({
  source: ["src/tokens.json"],
  usesDtcg: true,
  log: { verbosity: "silent" },
  hooks: {
    fileHeaders: { fumineko: () => [header] },
  },
  platforms: {
    css: {
      transforms: [...StyleDictionary.hooks.transformGroups.css, "fontFamily/next-font"],
      buildPath: "generated/",
      files: [
        { destination: "tokens.css", format: "css/variables", options: { fileHeader: "fumineko", outputReferences: true } },
      ],
    },
    ts: {
      transformGroup: "js",
      buildPath: "generated/",
      files: [{ destination: "tokens.ts", format: "javascript/es6", options: { fileHeader: "fumineko" } }],
    },
    swift: {
      transforms: ["attribute/cti", "name/camel"],
      buildPath: "generated/",
      files: [{ destination: "FuminekoColor.swift", format: "swiftui/colors", filter: (token) => token.$type === "color" }],
    },
    kotlin: {
      transforms: ["attribute/cti", "name/camel"],
      buildPath: "generated/",
      files: [{ destination: "FuminekoColor.kt", format: "kotlin/colors", filter: (token) => token.$type === "color" }],
    },
  },
});

await sd.buildAllPlatforms();
