// 디자인 토큰(DTCG JSON)에서 웹 CSS 변수와 TS 상수를 만든다. 생성물은 커밋하고 손으로 고치지 않는다.
import StyleDictionary from "style-dictionary";

const header = "생성 파일. packages/tokens/src/tokens.json을 고치고 pnpm gen을 다시 돌린다.";

const sd = new StyleDictionary({
  source: ["src/tokens.json"],
  usesDtcg: true,
  log: { verbosity: "silent" },
  hooks: {
    fileHeaders: { nobinobi: () => [header] },
  },
  platforms: {
    css: {
      transformGroup: "css",
      buildPath: "generated/",
      files: [
        { destination: "tokens.css", format: "css/variables", options: { fileHeader: "nobinobi", outputReferences: true } },
      ],
    },
    ts: {
      transformGroup: "js",
      buildPath: "generated/",
      files: [{ destination: "tokens.ts", format: "javascript/es6", options: { fileHeader: "nobinobi" } }],
    },
  },
});

await sd.buildAllPlatforms();
