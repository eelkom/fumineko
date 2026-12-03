import { test } from "node:test";
import assert from "node:assert/strict";
import { summarize, toMarkdown } from "./mutation-summary.mjs";

const mutant = (status, line, mutatorName = "ConditionalExpression", replacement = "true") => ({
  id: String(line),
  mutatorName,
  replacement,
  status,
  location: { start: { line, column: 3 }, end: { line, column: 9 } },
});
const report = {
  files: {
    "src/streak.ts": { mutants: [mutant("Killed", 4), mutant("Survived", 9, "EqualityOperator", "a <= b"), mutant("Timeout", 2)] },
    "src/note.ts": { mutants: [mutant("NoCoverage", 12), mutant("CompileError", 1), mutant("Ignored", 3)] },
  },
};

test("AC-1 생존과 테스트가 닿지 않은 뮤턴트를 파일·줄 순으로 모으고 점수를 낸다", () => {
  const result = summarize(report, "packages/domain/");
  assert.deepEqual(
    result.survivors.map((s) => `${s.file}:${s.line} ${s.status}`),
    ["packages/domain/src/note.ts:12 NoCoverage", "packages/domain/src/streak.ts:9 Survived"],
  );
  assert.equal(result.detected, 2);
  assert.equal(result.total, 4);
  assert.equal(result.score, 50);
});

test("AC-1 요약 첫 줄은 생존 수이고 표에 바뀐 코드가 나온다", () => {
  const markdown = toMarkdown(summarize(report));
  assert.equal(markdown.split("\n")[0], "뮤테이션 테스트: 살아남은 뮤턴트 2개 (잡힘 2/4, 점수 50%)");
  assert.match(markdown, /\| src\/streak\.ts:9:3 \| EqualityOperator \| `a <= b` \| 살아남음 \|/);
  assert.match(markdown, /\| src\/note\.ts:12:3 \| ConditionalExpression \| `true` \| 테스트가 닿지 않음 \|/);
});

test("AC-2 생존이 없으면 표 없이 0개라고 적는다", () => {
  const markdown = toMarkdown(summarize({ files: { "src/a.ts": { mutants: [mutant("Killed", 1)] } } }));
  assert.equal(markdown, "뮤테이션 테스트: 살아남은 뮤턴트 0개 (잡힘 1/1, 점수 100%)\n");
});

test("AC-1 보고서가 없거나 깨졌으면 그렇게 적는다", () => {
  assert.equal(toMarkdown(summarize(undefined)), "뮤테이션 테스트: 보고서가 없다\n");
  assert.equal(toMarkdown(summarize({})), "뮤테이션 테스트: 보고서가 없다\n");
});

test("AC-1 바뀐 코드의 줄바꿈과 세로 막대는 표를 깨지 않는다", () => {
  const markdown = toMarkdown(summarize({ files: { "src/a.ts": { mutants: [mutant("Survived", 1, "BlockStatement", "{\n  a || b\n}")] } } }));
  assert.match(markdown, /`\{ a \\\|\\\| b \}`/);
});
