import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkCore } from "./e2e-core.mjs";

const spec = (title, tags, ...statuses) => ({
  title,
  tags,
  file: "today.spec.ts",
  line: 13,
  tests: statuses.map((status, i) => ({ projectName: i ? "mobile" : "chromium", status })),
});
const report = (...specs) => ({
  suites: [{ title: "today.spec.ts", specs: [], suites: [{ title: "묶음", specs }] }],
  errors: [],
  stats: { expected: 3, unexpected: 1, flaky: 0, skipped: 0 },
});

test("AC-2 핵심 E2E가 두 프로젝트에서 모두 통과하면 다른 E2E가 실패해도 통과한다", () => {
  const result = checkCore(report(spec("저장", ["core"], "expected", "expected"), spec("배치", [], "unexpected")));
  assert.deepEqual(result.errors, []);
  assert.equal(result.passed, 2);
  assert.equal(checkCore(report(spec("저장", ["@core"], "expected"))).errors.length, 0);
});

test("AC-3 핵심 E2E가 실패하거나 건너뛰면 어느 검사인지 알리고 실패한다", () => {
  const { errors } = checkCore(report(spec("저장", ["core"], "expected", "unexpected"), spec("두 탭", ["core"], "skipped")));
  assert.deepEqual(errors, ["today.spec.ts:13 [mobile] 저장: 실패했다", "today.spec.ts:13 [chromium] 두 탭: 건너뛰었다"]);
});

test("AC-3 재시도로 통과한 핵심 E2E는 실패가 아니지만 따로 돌려준다", () => {
  const result = checkCore(report(spec("두 탭", ["core"], "flaky")));
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.flaky, ["today.spec.ts:13 [chromium] 두 탭"]);
});

test("AC-3 보고서가 없거나 핵심 E2E가 없거나 실행 오류가 있으면 실패한다", () => {
  assert.match(checkCore(undefined).errors[0], /보고서가 없거나/);
  assert.match(checkCore(report(spec("배치", [], "expected"))).errors[0], /핵심 E2E가 보고서에 없다/);
  const crashed = { ...report(spec("저장", ["core"], "expected")), errors: [{ message: "Error: webServer exited\nstack" }] };
  assert.deepEqual(checkCore(crashed).errors, ["E2E 실행 오류: Error: webServer exited"]);
});

test("AC-3 명령은 핵심 실패에 종료 코드 1, 통과에 0을 내고 요약에 핵심과 전체를 나눠 적는다", () => {
  const dir = mkdtempSync(join(tmpdir(), "e2e-core-"));
  const summary = join(dir, "summary.md");
  const run = (body) => {
    const file = join(dir, "report.json");
    writeFileSync(file, JSON.stringify(body));
    writeFileSync(summary, "");
    try {
      execFileSync(process.execPath, ["scripts/check-e2e-core.mjs", file], { env: { ...process.env, GITHUB_STEP_SUMMARY: summary }, stdio: "pipe" });
      return 0;
    } catch (error) {
      return error.status;
    }
  };
  assert.equal(run(report(spec("저장", ["core"], "expected"), spec("배치", [], "unexpected"))), 0);
  assert.match(readFileSync(summary, "utf8"), /핵심\(@core, 필수\): 통과.*\n- 전체\(비필수\): 통과 3, 실패 1/);
  assert.equal(run(report(spec("저장", ["core"], "unexpected"))), 1);
  assert.equal(run({}), 1);
});
