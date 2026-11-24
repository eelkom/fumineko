import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAgentDocs, checkIndex } from "./agent-docs.mjs";

const check = (tree) => checkAgentDocs(Object.keys(tree), (file) => tree[file]);

test("AC-1 AGENTS.md마다 그것을 불러오는 CLAUDE.md가 있으면 통과한다", () => {
  assert.deepEqual(
    check({
      "AGENTS.md": "# 규칙",
      "CLAUDE.md": "@AGENTS.md\n",
      "apps/web/AGENTS.md": "# 웹 규칙",
      "apps/web/CLAUDE.md": "@AGENTS.md\n\nClaude 전용 메모\n",
      "apps/web/README.md": "",
      ".claude/skills/vercel-react-best-practices/AGENTS.md": "# 받아 온 원본",
    }),
    [],
  );
});

test("AC-1 CLAUDE.md 없는 AGENTS.md는 막는다", () => {
  const errors = check({ "AGENTS.md": "", "CLAUDE.md": "@AGENTS.md", "apps/mobile/AGENTS.md": "" });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^apps\/mobile\/AGENTS\.md: .*apps\/mobile\/CLAUDE\.md/);
});

test("AC-1 AGENTS.md를 불러오지 않는 CLAUDE.md는 막는다", () => {
  assert.equal(check({ "AGENTS.md": "", "CLAUDE.md": "규칙을 여기 직접 쓴다" }).length, 1);
  assert.equal(check({ "AGENTS.md": "", "CLAUDE.md": "@../AGENTS.md" }).length, 1);
  assert.equal(check({ "AGENTS.md": "", "CLAUDE.md": "`@AGENTS.md`를 본다" }).length, 1);
});

test("AC-1 AGENTS.md 없는 CLAUDE.md는 막는다", () => {
  const errors = check({ "AGENTS.md": "", "CLAUDE.md": "@AGENTS.md", "apps/server/CLAUDE.md": "서버 규칙" });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /^apps\/server\/CLAUDE\.md: /);
});

test("BOM으로 시작해도 불러오는 줄을 읽고, 코드 블록 안의 줄은 세지 않는다", () => {
  assert.deepEqual(check({ "AGENTS.md": "", "CLAUDE.md": "\uFEFF@AGENTS.md\r\n" }), []);
  assert.equal(check({ "AGENTS.md": "", "CLAUDE.md": "예시\n\n```md\n@AGENTS.md\n```\n" }).length, 1);
});

test("이 저장소의 규칙 파일은 짝이 맞다", () => {
  assert.deepEqual(checkIndex(), []);
});
