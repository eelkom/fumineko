import { test } from "node:test";
import assert from "node:assert/strict";
import { checkCommit } from "./commit-rules.mjs";

test("올바른 제목은 통과한다", () => {
  assert.deepEqual(checkCommit("feat(timer): 완료하면 영구 마디를 만든다 · #12"), []);
  assert.deepEqual(checkCommit("docs: README를 고친다"), []);
  assert.deepEqual(checkCommit("Merge pull request #3 from eelkom/feat/x"), []);
});

test("형식·마침표·대시·AI 공동 작성자를 막는다", () => {
  assert.equal(checkCommit("타이머 고침").length, 1);
  assert.equal(checkCommit("feat(timer): 고친다.").length, 1);
  assert.equal(checkCommit("feat(timer): 고친다 \u2014 이유").length, 1);
  assert.equal(checkCommit("feat: 고친다\n\nCo-Authored-By: Claude <noreply@anthropic.com>").length, 1);
});
