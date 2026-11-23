import { test } from "node:test";
import assert from "node:assert/strict";
import { checkCommit } from "./commit-rules.mjs";

test("올바른 제목은 통과한다", () => {
  assert.deepEqual(checkCommit("feat(timer): 완료하면 영구 마디를 만든다\n\nRefs: #12"), []);
  assert.deepEqual(checkCommit("docs: README를 고친다"), []);
  assert.deepEqual(checkCommit("Merge pull request #3 from eelkom/feat/x"), []);
});

test("autosquash로 합쳐질 fixup 커밋은 통과하고, amend 커밋은 새 메시지를 검사한다", () => {
  assert.deepEqual(checkCommit("fixup! feat(timer): 완료하면 영구 마디를 만든다"), []);
  assert.deepEqual(checkCommit("amend! feat(timer): 완료하면 영구 마디를 만든다\n\nfeat(timer): 완료하면 영구 마디를 남긴다\n\nRefs: #12"), []);
  assert.equal(checkCommit("fixup feat(timer): 빠진 느낌표").length, 1);
  assert.equal(checkCommit("amend! feat(timer): 완료하면 영구 마디를 만든다\n\n타이머 고침").length, 1);
  assert.equal(checkCommit("amend! feat(timer): 완료하면 영구 마디를 만든다").length, 1);
});

test("Refs·FR 트레일러는 본문 마지막 문단에 쓴다", () => {
  assert.deepEqual(checkCommit("feat(timer): 완료하면 영구 마디를 만든다\n\n설명\n\nRefs: #12\nFR: FR-TIMER-02"), []);
  assert.deepEqual(checkCommit("feat(note): 쪽지를 보여 준다\n\nRefs: #10, #15\nFR: FR-NOTE-01, FR-NOTE-02, NFR-TIME-01"), []);
  assert.equal(checkCommit("feat(note): 쪽지를 보여 준다\n\nRefs: 10").length, 1);
  assert.equal(checkCommit("feat(note): 쪽지를 보여 준다\n\nRefs: #10 #15").length, 1);
  assert.equal(checkCommit("feat(note): 쪽지를 보여 준다\n\nRefs #10").length, 1);
  assert.equal(checkCommit("feat(note): 쪽지를 보여 준다\n\nFR: FR-NOTE-01 FR-NOTE-02").length, 1);
  assert.equal(checkCommit("feat(note): 쪽지를 보여 준다\n\nFR: note-01").length, 1);
});

test("영역 이름에 숫자가 든 NFR-ID도 트레일러에 쓸 수 있다", () => {
  assert.deepEqual(checkCommit("feat(web): 문구를 붙인다\n\nRefs: #33\nFR: NFR-I18N-01"), []);
  assert.deepEqual(checkCommit("feat(web): 대비를 맞춘다\n\nFR: NFR-A11Y-01"), []);
  assert.deepEqual(checkCommit("feat(web): 문구를 붙인다\n\nFR: FR-ENTRY-01, NFR-I18N-01, NFR-A11Y-01"), []);
  assert.equal(checkCommit("feat(web): 문구를 붙인다\n\nFR: NFR-1I8N-01").length, 1);
});

test("제목의 이슈 번호·FR-ID와 긴 제목을 막는다", () => {
  assert.equal(checkCommit("feat(timer): 완료하면 영구 마디를 만든다 · #12").length, 1);
  assert.equal(checkCommit("feat(timer): 완료하면 영구 마디를 만든다 · FR-TIMER-02").length, 1);
  assert.deepEqual(checkCommit("style(ui): 색을 #3F5F7A로 바꾼다"), []);
  assert.equal(checkCommit("fix(time): 자정 판정을 고친다 · NFR-TIME-01").length, 1);
  assert.equal(checkCommit("fix(web): 문구를 고친다 · NFR-I18N-01").length, 1);
  assert.equal(checkCommit("fix(web): 대비를 고친다 · NFR-A11Y-01").length, 1);
  assert.equal(checkCommit(`feat(note): ${"가".repeat(70)}`).length, 1);
});

test("형식·마침표·대시·AI 공동 작성자를 막는다", () => {
  assert.equal(checkCommit("타이머 고침").length, 1);
  assert.equal(checkCommit("feat(timer): 고친다.").length, 1);
  assert.equal(checkCommit("feat(timer): 고친다 \u2014 이유").length, 1);
  assert.equal(checkCommit("feat: 고친다\n\nCo-Authored-By: Claude <noreply@anthropic.com>").length, 1);
});
