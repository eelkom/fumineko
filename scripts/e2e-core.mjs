// Playwright JSON 보고서에서 `@core` 태그가 붙은 핵심 E2E의 최종 결과를 가른다.
// 전체 E2E는 비필수라 단계가 초록이어도 실패가 섞일 수 있으므로, 핵심 검사의 통과는 이 판정으로만 말한다.
const CORE = "core";

const isCore = (spec) => (spec.tags ?? []).some((tag) => tag.replace(/^@/, "") === CORE);

/** 보고서의 모든 spec을 파일과 줄까지 펼친다. */
function* specs(suites = []) {
  for (const suite of suites) {
    yield* suite.specs ?? [];
    yield* specs(suite.suites);
  }
}

/**
 * 핵심 E2E를 판정한다. errors가 비어야 통과다. flaky는 재시도로 통과한 핵심 검사로, 실패는 아니지만 따로 알린다.
 * 핵심 검사가 하나도 없거나 건너뛰었으면 돌지 않은 것이므로 실패다.
 */
export function checkCore(report) {
  if (!report || !Array.isArray(report.suites)) return { errors: ["E2E 보고서가 없거나 읽을 수 없다"], flaky: [], passed: 0, stats: undefined };
  const errors = [...(report.errors ?? []).map((error) => `E2E 실행 오류: ${String(error.message ?? "").split("\n")[0]}`)];
  const flaky = [];
  let passed = 0;
  let found = 0;
  for (const spec of specs(report.suites)) {
    if (!isCore(spec)) continue;
    for (const test of spec.tests ?? []) {
      found += 1;
      const name = `${spec.file}:${spec.line} [${test.projectName}] ${spec.title}`;
      if (test.status === "expected") passed += 1;
      else if (test.status === "flaky") {
        passed += 1;
        flaky.push(name);
      } else errors.push(`${name}: ${test.status === "skipped" ? "건너뛰었다" : "실패했다"}`);
    }
  }
  if (found === 0) errors.push('"@core" 태그가 붙은 핵심 E2E가 보고서에 없다');
  return { errors, flaky, passed, stats: report.stats };
}
