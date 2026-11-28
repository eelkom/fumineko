// 디자인 토큰(DTCG JSON)에서 웹 CSS 변수와 TS 상수를 만든다. 생성물은 커밋하고 손으로 고치지 않는다.
import StyleDictionary from "style-dictionary";

const header = "생성 파일. packages/tokens/src/tokens.json을 고치고 pnpm gen을 다시 돌린다.";

// 웹은 글꼴을 next/font로 사이트 안에서 내준다. next/font는 글꼴 이름을 바꿔 CSS 변수(--font-<이름>)로 알려 주므로,
// 웹 CSS에서는 글꼴 이름 앞에 그 변수를 둔다. 변수가 없는 곳(Storybook 등)에서는 원래 이름으로 돌아간다.
const SELF_HOSTED = ["Noto Sans KR", "Noto Sans JP", "Inter Tight", "Gaegu", "Klee One"];
const fontVar = (name) => `--font-${name.toLowerCase().replaceAll(" ", "-")}`;
StyleDictionary.registerTransform({
  name: "fontFamily/next-font",
  type: "value",
  filter: (token) => token.$type === "fontFamily",
  transform: (token) =>
    // 여러 단어 이름은 따옴표로, 한 단어 이름(Gaegu)은 따옴표 없이 나온다
    SELF_HOSTED.reduce((value, name) => value.replace(new RegExp(`'${name}'|^${name}(?=,)`), `var(${fontVar(name)}, '${name}')`), token.$value),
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
  },
});

await sd.buildAllPlatforms();
